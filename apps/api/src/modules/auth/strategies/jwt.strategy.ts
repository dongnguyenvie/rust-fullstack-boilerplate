import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserAuthCacheService } from '@core/services/user-auth-cache.service';

export interface JwtPayload {
  sub: string;
  email: string;
  privileges: number[];
  roleIds: string[];
  /** Set to `member` on member tokens, which never authorise staff operations. */
  typ?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly users: UserAuthCacheService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.publicKey') ?? '',
      algorithms: ['RS256'],
    });
  }

  /**
   * The token proves who the caller is; what they may do is read live. The
   * `privileges` / `roleIds` claims are a snapshot from sign-in, so trusting
   * them kept a removed role (or a disabled user) working until the token
   * expired — 24 h by default (S09-12). Read through `UserAuthCacheService`
   * (30 s, invalidated by every role/privilege write) instead of a database
   * read per request; role → permission resolution stays in `RoleCacheService`.
   */
  async validate(payload: JwtPayload) {
    if (!payload.sub || payload.typ === 'member') throw new UnauthorizedException();
    const user = await this.users.load(payload.sub);
    if (!user) throw new UnauthorizedException();
    return { id: payload.sub, email: user.email, privileges: user.privileges, roleIds: user.roleIds };
  }
}
