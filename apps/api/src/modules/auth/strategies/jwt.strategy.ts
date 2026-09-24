import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AdminAuthService } from '../../admin/admin-auth.service';

export interface JwtPayload {
  sub: string;
  email: string;
  privileges: number[];
  roleIds: string[];
  /** `admin` on admin tokens; member tokens (`member`) never authorise admin operations (ADM-1). */
  typ?: string;
  /** Admin session id. */
  sid?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly admins: AdminAuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.publicKey') ?? '',
      algorithms: ['RS256'],
    });
  }

  /**
   * `PoliciesGuard` routes are the admin console (ADM-2): only an admin access token (`typ = admin`)
   * passes. The token proves who the caller is and which session; the account (still active) and the
   * session (not revoked or expired) are read live, and the role's permissions come from the
   * `packages/core` catalog, so a disabled admin or a role change applies on the next request.
   */
  async validate(payload: JwtPayload) {
    if (payload.typ !== 'admin' || !payload.sub || !payload.sid) throw new UnauthorizedException();
    const principal = await this.admins.principal(payload.sub, payload.sid);
    if (!principal) throw new UnauthorizedException();
    return principal;
  }
}
