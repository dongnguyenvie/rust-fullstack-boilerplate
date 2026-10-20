import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { ReportUserInput, SyncContactBlocksInput } from './dtos/safety.dto';
import { BlockUserInput } from './dtos/block-user.input';
import { BlockUserOutput } from './dtos/block-user.output';
import { ContactBlockConfigOutput } from './dtos/contact-block-config.output';
import { ContactBlocksOutput } from './dtos/contact-blocks.output';
import { RemoveAllContactBlocksOutput } from './dtos/remove-all-contact-blocks.output';
import { ReportUserOutput } from './dtos/report-user.output';
import { ReportableContactsOutput } from './dtos/reportable-contacts.output';
import { SyncContactBlocksOutput } from './dtos/sync-contact-blocks.output';
import { SafetyService } from './safety.service';
import { ContactBlocksService } from './services/contact-blocks.service';

@Resolver()
export class SafetyResolver {
  constructor(
    private readonly safety: SafetyService,
    private readonly contacts: ContactBlocksService,
  ) {}

  /** SAF-1..7: silent and permanent; `ok` also when already blocked. */
  @MemberGuard()
  @Mutation(() => BlockUserOutput)
  async blockUser(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: BlockUserInput,
  ): Promise<BlockUserOutput> {
    return { ok: await this.safety.block(user.id, input.userId) };
  }

  /** SAF-9..17: reports and blocks; `ok` means "Thanks, we'll review this" (SAF-14). */
  @MemberGuard()
  @Mutation(() => ReportUserOutput)
  async reportUser(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ReportUserInput,
  ): Promise<ReportUserOutput> {
    return { ok: await this.safety.report(user.id, input) };
  }

  /** SAF-13: Settings → Past matches. */
  @MemberGuard()
  @Query(() => ReportableContactsOutput)
  async reportableContacts(@CurrentUser() user: MemberPrincipal): Promise<ReportableContactsOutput> {
    return { contacts: await this.safety.reportableContacts(user.id) };
  }

  /** SAF-49: pepper the device hashes its contacts with. */
  @MemberGuard()
  @Query(() => ContactBlockConfigOutput)
  contactBlockConfig(): ContactBlockConfigOutput {
    return this.contacts.blockConfig();
  }

  /** SAF-55 */
  @MemberGuard()
  @Query(() => ContactBlocksOutput)
  async contactBlocks(@CurrentUser() user: MemberPrincipal): Promise<ContactBlocksOutput> {
    return { summary: await this.contacts.summary(user.id) };
  }

  /** SAF-48..51: replaces the whole set. */
  @MemberGuard()
  @Mutation(() => SyncContactBlocksOutput)
  async syncContactBlocks(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: SyncContactBlocksInput,
  ): Promise<SyncContactBlocksOutput> {
    return { summary: await this.contacts.sync(user.id, input) };
  }

  /** SAF-52 */
  @MemberGuard()
  @Mutation(() => RemoveAllContactBlocksOutput)
  async removeAllContactBlocks(@CurrentUser() user: MemberPrincipal): Promise<RemoveAllContactBlocksOutput> {
    return { ok: await this.contacts.removeAll(user.id) };
  }
}
