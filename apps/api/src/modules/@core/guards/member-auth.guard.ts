import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';
import { AuthErrorCode } from '@repo/core';
import { AuthError } from '../auth/auth.errors';
import { CONSENT_CHECKER, type ConsentChecker } from '../auth/consent.port';
import type { MemberPrincipal } from '../auth/principals';

export const SKIP_CONSENT_KEY = 'auth:skipConsent';

function requestOf(context: ExecutionContext) {
  return context.getType<GqlContextType>() === 'graphql'
    ? GqlExecutionContext.create(context).getContext().req
    : context.switchToHttp().getRequest();
}

/** Member access token + live session (ACC-30, ACC-36). Staff tokens are rejected. */
@Injectable()
export class MemberAuthGuard extends AuthGuard('member-jwt') {
  getRequest(context: ExecutionContext) {
    return requestOf(context);
  }

  handleRequest<T>(err: Error, user: T): T {
    if (err || !user) throw err || new UnauthorizedException();
    return user;
  }
}

/** Blocks everything but `@SkipConsent()` routes until the current Terms and Privacy are accepted (ACC-27). */
@Injectable()
export class ConsentGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(CONSENT_CHECKER) private readonly consents: ConsentChecker,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CONSENT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) return true;
    const user = requestOf(context)?.user as MemberPrincipal | undefined;
    if (!user) throw new UnauthorizedException();
    if (!(await this.consents.hasCurrent(user.id))) throw new AuthError(AuthErrorCode.CONSENT_REQUIRED);
    return true;
  }
}

/** Member route: valid member session and accepted consent. `req.user` is a `MemberPrincipal`. */
export function MemberGuard() {
  return applyDecorators(UseGuards(MemberAuthGuard, ConsentGuard));
}

/** Member route that stays open before consent is accepted (consent, sign-out, delete account, legal documents). */
export function MemberGuardSkipConsent() {
  return applyDecorators(SetMetadata(SKIP_CONSENT_KEY, true), UseGuards(MemberAuthGuard, ConsentGuard));
}
