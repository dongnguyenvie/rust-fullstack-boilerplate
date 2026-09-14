import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../@core/prisma/prisma.service';
import { SignInInput, SignInOutput } from './dtos/sign-in.dto';
import { PaginationInput } from '@modules/@shared/dtos/pagination.input';
import { PreAuthTokenService } from './services/pre-auth-token.service';
import { TwoFactorService } from '../two-factor/two-factor.service';
import { PermissionKey, Privilege, RoleName, TwoFactorMethod } from '@repo/core';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { UserAuthCacheService } from '@core/services/user-auth-cache.service';
import * as bcrypt from 'bcrypt';
import { toSafeAuthUser } from './safe-auth-user.mapper';

const MAX_RESENDS = 3;
const RESEND_WINDOW_S = 5 * 60;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly preAuthToken: PreAuthTokenService,
    private readonly twoFactorService: TwoFactorService,
    private readonly rateLimiter: RateLimiterService,
    private readonly users: UserAuthCacheService,
  ) {}

  async signIn(dto: SignInInput): Promise<SignInOutput> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');
    if (!user.password) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    if (user.twoFactorEnabled) {
      const method = user.twoFactorMethod as TwoFactorMethod;
      const token = this.preAuthToken.issue(user.id);
      if (method === TwoFactorMethod.EMAIL) {
        await this.twoFactorService.issueEmailChallenge(user.id);
      }
      this.logger.log(`2fa_challenge_issued userId=${user.id} method=${method}`);
      return { twoFactorRequired: true, preAuthToken: token, twoFactorMethod: method };
    }

    const claims = await this.loadTokenClaims(user.id);
    const accessToken = this.generateToken(user.id, user.email, claims.privileges, claims.roleIds);
    return { accessToken, user: toSafeAuthUser(user), twoFactorRequired: false };
  }

  async verifyTwoFactor(preAuthToken: string, code: string) {
    const { sub: userId } = this.preAuthToken.verify(preAuthToken);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');
    if (!user.twoFactorEnabled || !user.twoFactorMethod) {
      throw new UnauthorizedException('2FA not enabled for this user');
    }
    await this.twoFactorService.verifyCode(userId, user.twoFactorMethod as TwoFactorMethod, code);
    const claims = await this.loadTokenClaims(userId);
    const accessToken = this.generateToken(userId, user.email, claims.privileges, claims.roleIds);
    this.logger.log(`2fa_verified userId=${userId}`);
    return { accessToken, user: toSafeAuthUser(user) };
  }

  async resendEmailChallenge(preAuthToken: string): Promise<{ sent: boolean }> {
    const { sub: userId } = this.preAuthToken.verify(preAuthToken);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');
    if (user.twoFactorMethod !== TwoFactorMethod.EMAIL) {
      throw new BadRequestException('Resend only available for EMAIL 2FA method');
    }
    await this.checkResendRateLimit(userId);
    await this.twoFactorService.issueEmailChallenge(userId);
    this.logger.log(`2fa_email_resent userId=${userId}`);
    return { sent: true };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    return toSafeAuthUser(user);
  }

  /** The user's role names + flattened permission keys — for client routing & UI gating. */
  async getMyAccess(userId: string): Promise<{ roles: RoleName[]; permissions: PermissionKey[] }> {
    const rows = await this.prisma.userRole.findMany({
      where: { userId, role: { deletedAt: null } },
      select: {
        role: {
          select: {
            name: true,
            rolePermissions: { select: { permission: { select: { key: true } } } },
          },
        },
      },
    });
    const roles = rows.map((r) => r.role.name as RoleName);
    const permissions = [
      ...new Set(rows.flatMap((r) => r.role.rolePermissions.map((rp) => rp.permission.key as PermissionKey))),
    ];
    return { roles, permissions };
  }

  async listUsers(pagination?: PaginationInput) {
    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = { deletedAt: null };
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      this.prisma.user.count({ where }),
    ]);
    return { data: data.map((row) => toSafeAuthUser(row)), meta: { total, page, limit } };
  }

  /**
   * Set a user's numeric privileges. SUPER_ADMIN-only at the resolver, because
   * the only meaningful privilege IS SUPER_ADMIN and it bypasses every RBAC
   * check — letting any grantable permission reach this would let any admin promote
   * themselves past the whole permission system.
   *
   * Two further guards here:
   *  - reject values that are not real Privilege members (the input is a bare
   *    number[], so `[999]` would otherwise be written straight to the column);
   *  - refuse to strip the last SUPER_ADMIN, which would lock everyone out of
   *    this mutation permanently — there would be nobody left allowed to call it.
   */
  async updateUserPrivileges(userId: string, privileges: number[], actingUserId: string) {
    const allowed = new Set(
      Object.values(Privilege).filter((v): v is Privilege => typeof v === 'number'),
    );
    const unknown = privileges.filter((p) => !allowed.has(p as Privilege));
    if (unknown.length) {
      throw new BadRequestException(`Unknown privilege value(s): ${unknown.join(', ')}`);
    }

    const target = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { privileges: true, email: true },
    });
    if (!target) throw new NotFoundException(`User ${userId} not found`);

    const wasSuperAdmin = target.privileges.includes(Privilege.SUPER_ADMIN);
    const willBeSuperAdmin = privileges.includes(Privilege.SUPER_ADMIN);
    if (wasSuperAdmin && !willBeSuperAdmin) {
      const othersRemaining = await this.prisma.user.count({
        where: {
          privileges: { has: Privilege.SUPER_ADMIN },
          deletedAt: null,
          id: { not: userId },
        },
      });
      if (othersRemaining === 0) {
        throw new BadRequestException(
          'Cannot remove the last super admin — promote another user first',
        );
      }
    }

    const updated = await this.prisma.user.update({ where: { id: userId }, data: { privileges } });
    await this.users.invalidate(userId);
    // Logged as well as audited by callers: this is the single most
    // privilege-sensitive mutation in the system.
    this.logger.warn(
      `privileges_changed acting_user=${actingUserId} target=${target.email} ` +
        `from=[${target.privileges.join(',')}] to=[${privileges.join(',')}]`,
    );
    return toSafeAuthUser(updated);
  }

  async getDashboardStats() {
    const [totalUsers, activeUsers, totalRoles] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null, isActive: true } }),
      this.prisma.role.count({ where: { deletedAt: null } }),
    ]);
    return { totalUsers, activeUsers, totalRoles };
  }

  /**
   * Per-account (not per-IP) resend cap, so it survives a client changing IP.
   * Redis-backed: an in-process counter would let N instances allow N x the cap.
   */
  private async checkResendRateLimit(userId: string): Promise<void> {
    const ok = await this.rateLimiter.consume(`rl:2fa-resend:${userId}`, MAX_RESENDS, RESEND_WINDOW_S);
    if (!ok) {
      throw new BadRequestException('Too many resend attempts — wait 5 minutes');
    }
  }

  private generateToken(
    userId: string,
    email: string,
    privileges: number[] = [],
    roleIds: string[] = [],
  ): string {
    return this.jwtService.sign({ sub: userId, email, privileges, roleIds });
  }

  private async loadTokenClaims(
    userId: string,
  ): Promise<{ privileges: number[]; roleIds: string[] }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { privileges: true, userRoles: { select: { roleId: true } } },
    });
    return {
      privileges: user?.privileges ?? [],
      roleIds: user?.userRoles.map((ur) => ur.roleId) ?? [],
    };
  }
}
