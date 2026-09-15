import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';

/** Lets the request through; sets `req.user` (a `MemberPrincipal`) only when a valid member token is present. */
@Injectable()
export class OptionalMemberAuthGuard extends AuthGuard('member-jwt') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await super.canActivate(context);
    } catch {
      // Anonymous submission (website form).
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
