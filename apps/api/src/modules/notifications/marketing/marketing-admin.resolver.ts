import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@core/auth/client-meta.decorator';
import type { ClientMeta } from '@core/auth/session.service';
import { AdminCampaignInput } from './dtos/admin-campaign.input';
import { AdminCampaignOutput } from './dtos/admin-campaign.output';
import { AdminCampaignAudienceInput } from './dtos/admin-campaign-audience.input';
import { AdminCampaignAudienceOutput } from './dtos/admin-campaign-audience.output';
import { AdminCampaignPreviewInput } from './dtos/admin-campaign-preview.input';
import { AdminCampaignPreviewOutput } from './dtos/admin-campaign-preview.output';
import { AdminCampaignsInput } from './dtos/admin-campaigns.input';
import { AdminCampaignsOutput } from './dtos/admin-campaigns.output';
import { AdminCancelCampaignInput } from './dtos/admin-cancel-campaign.input';
import { AdminCancelCampaignOutput } from './dtos/admin-cancel-campaign.output';
import { AdminCreateCampaignInput } from './dtos/admin-create-campaign.input';
import { AdminCreateCampaignOutput } from './dtos/admin-create-campaign.output';
import { AdminScheduleCampaignInput } from './dtos/admin-schedule-campaign.input';
import { AdminScheduleCampaignOutput } from './dtos/admin-schedule-campaign.output';
import { AdminTestSendCampaignInput } from './dtos/admin-test-send-campaign.input';
import { AdminTestSendCampaignOutput } from './dtos/admin-test-send-campaign.output';
import { AdminUpdateCampaignInput } from './dtos/admin-update-campaign.input';
import { AdminUpdateCampaignOutput } from './dtos/admin-update-campaign.output';
import { CampaignAudienceService } from './campaign-audience.service';
import { CampaignPreviewService } from './campaign-preview.service';
import { CampaignReaderService } from './campaign-reader.service';
import { CampaignsService } from './campaigns.service';

/** `/admin/campaigns` (ADM-34, MKT-7..13, MKT-19). Every mutation is audited by the service. */
@Resolver()
export class AdminCampaignsResolver {
  constructor(
    private readonly campaigns: CampaignsService,
    private readonly reader: CampaignReaderService,
    private readonly audience: CampaignAudienceService,
    private readonly previews: CampaignPreviewService,
  ) {}

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => AdminCampaignsOutput)
  adminCampaigns(@Args('input') input: AdminCampaignsInput): Promise<AdminCampaignsOutput> {
    return this.reader.list(input);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => AdminCampaignOutput)
  async adminCampaign(@Args('input') input: AdminCampaignInput): Promise<AdminCampaignOutput> {
    return { campaign: await this.reader.get(input.id) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => AdminCampaignAudienceOutput)
  async adminCampaignAudience(
    @Args('input') input: AdminCampaignAudienceInput,
  ): Promise<AdminCampaignAudienceOutput> {
    return { count: await this.audience.audienceSize(input.segment) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Query(() => AdminCampaignPreviewOutput)
  adminCampaignPreview(@Args('input') input: AdminCampaignPreviewInput): Promise<AdminCampaignPreviewOutput> {
    return this.previews.preview(input.id, input.locale);
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminCreateCampaignOutput)
  async adminCreateCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminCreateCampaignInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminCreateCampaignOutput> {
    return { campaign: await this.campaigns.create(user.id, input, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminUpdateCampaignOutput)
  async adminUpdateCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminUpdateCampaignInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminUpdateCampaignOutput> {
    return { campaign: await this.campaigns.update(user.id, input.id, input, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminTestSendCampaignOutput)
  async adminTestSendCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminTestSendCampaignInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminTestSendCampaignOutput> {
    return { ok: await this.previews.testSend(user.id, input.id, input.locale, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminScheduleCampaignOutput)
  async adminScheduleCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminScheduleCampaignInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminScheduleCampaignOutput> {
    return { campaign: await this.campaigns.schedule(user.id, input.id, input.scheduledAt, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.CAMPAIGN_WRITE] })
  @Mutation(() => AdminCancelCampaignOutput)
  async adminCancelCampaign(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminCancelCampaignInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminCancelCampaignOutput> {
    return { campaign: await this.campaigns.cancel(user.id, input.id, meta) };
  }
}
