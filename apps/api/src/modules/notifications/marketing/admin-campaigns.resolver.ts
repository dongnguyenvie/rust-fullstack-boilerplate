import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminCampaign, AdminCampaignPage, CampaignInput, CampaignPreview } from './dtos/marketing.dto';
import { CampaignLocale, CampaignSegment } from './marketing.constants';
import { CampaignsService } from './campaigns.service';

/** Set by `PermissionsGuard` on the request user: the AdminAccount id. */
interface StaffPrincipal {
  id: string;
}

/** `/admin/campaigns` (ADM-34, MKT-7..13, MKT-19). Every mutation is audited by the service. */
@Resolver()
export class AdminCampaignsResolver {
  constructor(private readonly campaigns: CampaignsService) {}

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => AdminCampaignPage)
  adminCampaigns(
    @Args('first', { type: () => Int, nullable: true }) first: number | null,
    @Args('after', { type: () => String, nullable: true }) after: string | null,
  ) {
    return this.campaigns.list(first ?? undefined, after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => AdminCampaign)
  adminCampaign(@Args('id', { type: () => ID }) id: string) {
    return this.campaigns.get(id);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => Int)
  adminCampaignAudience(@Args('segment', { type: () => CampaignSegment }) segment: CampaignSegment) {
    return this.campaigns.audienceSize(segment);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => CampaignPreview)
  adminPreviewCampaign(
    @Args('id', { type: () => ID }) id: string,
    @Args('locale', { type: () => CampaignLocale }) locale: CampaignLocale,
  ) {
    return this.campaigns.preview(id, locale);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminCampaign)
  adminCreateCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: CampaignInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.campaigns.create(user.id, input, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminCampaign)
  adminUpdateCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: CampaignInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.campaigns.update(user.id, id, input, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => Boolean)
  adminTestSendCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('id', { type: () => ID }) id: string,
    @Args('locale', { type: () => CampaignLocale }) locale: CampaignLocale,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.campaigns.testSend(user.id, id, locale, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminCampaign)
  adminScheduleCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('id', { type: () => ID }) id: string,
    @Args('scheduledAt') scheduledAt: Date,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.campaigns.schedule(user.id, id, scheduledAt, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminCampaign)
  adminCancelCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('id', { type: () => ID }) id: string,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.campaigns.cancel(user.id, id, meta);
  }
}
