import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { SessionService, MemberTokenClaims } from '../services/session.service';
import type { MemberPrincipal } from '../guards/member-auth.guard';

@Injectable()
export class MemberJwtStrategy extends PassportStrategy(Strategy, 'member-jwt') {
  constructor(
    config: ConfigService,
    private readonly sessions: SessionService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('jwt.publicKey') ?? '',
      algorithms: ['RS256'],
    });
  }

  async validate(payload: Partial<MemberTokenClaims>): Promise<MemberPrincipal> {
    if (payload.typ !== 'member' || !payload.sub || !payload.sid) throw new UnauthorizedException();
    if (!(await this.sessions.isActive(payload.sid))) throw new UnauthorizedException();
    return { id: payload.sub, sessionId: payload.sid };
  }
}
