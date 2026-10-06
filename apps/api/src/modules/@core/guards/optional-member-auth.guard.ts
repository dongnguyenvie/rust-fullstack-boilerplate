import { ExecutionContext, Injectable, UseGuards, applyDecorators } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';

/** Lets the request through; sets `req.user` (a `MemberPrincipal`) only when a valid member token is present. */
@Injectable()
export class OptionalMemberAuthGuard extends AuthGuard('member-jwt') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await super.canActivate(context);
    } catch {
      // Anonymous caller (website form).
    }
    return true;
  }

  getRequest(context: ExecutionContext) {
    return GqlExecutionContext.create(context).getContext().req;
  }

  handleRequest<T>(_err: Error | null, user: T | false): T | undefined {
    return user || undefined;
  }
}

/** Public route that personalises for a signed-in member: `req.user` is a `MemberPrincipal` or undefined. */
export function OptionalMemberGuard() {
  return applyDecorators(UseGuards(OptionalMemberAuthGuard));
}
