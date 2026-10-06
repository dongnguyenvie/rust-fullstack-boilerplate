import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { ContactBlockConfig, ContactBlockSummary, ReportableContact, ReportUserInput, SyncContactBlocksInput } from './dtos/safety.dto';
import { SafetyService } from './safety.service';
import { ContactBlocksService } from './services/contact-blocks.service';

@Resolver()
export class SafetyResolver {
  constructor(
    private readonly safety: SafetyService,
    private readonly contacts: ContactBlocksService,
  ) {}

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

  /** SAF-49: pepper the device hashes its contacts with. */
  @MemberGuard()
  @Query(() => ContactBlockConfig)
  contactBlockConfig() {
    return this.contacts.blockConfig();
  }

  /** SAF-55 */
  @MemberGuard()
  @Query(() => ContactBlockSummary)
  contactBlocks(@CurrentUser() user: MemberPrincipal) {
    return this.contacts.summary(user.id);
  }

  /** SAF-48..51: replaces the whole set. */
  @MemberGuard()
  @Mutation(() => ContactBlockSummary)
  syncContactBlocks(@CurrentUser() user: MemberPrincipal, @Args('input') input: SyncContactBlocksInput) {
    return this.contacts.sync(user.id, input);
  }

  /** SAF-52 */
  @MemberGuard()
  @Mutation(() => Boolean)
  removeAllContactBlocks(@CurrentUser() user: MemberPrincipal) {
    return this.contacts.removeAll(user.id);
  }
}
