import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard, type MemberPrincipal } from '@modules/auth/guards/member-auth.guard';
import { ReportableContact, ReportUserInput } from './dtos/safety.dto';
import { SafetyService } from './safety.service';

@Resolver()
export class SafetyResolver {
  constructor(private readonly safety: SafetyService) {}

  /** SAF-1..7: silent and permanent; true also when already blocked. */
  @MemberGuard()
  @Mutation(() => Boolean)
  blockUser(@CurrentUser() user: MemberPrincipal, @Args('userId', { type: () => ID }) userId: string) {
    return this.safety.block(user.id, userId);
  }

  /** SAF-9..17: reports and blocks; true means "Thanks, we'll review this" (SAF-14). */
  @MemberGuard()
  @Mutation(() => Boolean)
  reportUser(@CurrentUser() user: MemberPrincipal, @Args('input') input: ReportUserInput) {
    return this.safety.report(user.id, input);
  }

  /** SAF-13: Settings → Past matches. */
  @MemberGuard()
  @Query(() => [ReportableContact])
  reportableContacts(@CurrentUser() user: MemberPrincipal) {
    return this.safety.reportableContacts(user.id);
  }
}
