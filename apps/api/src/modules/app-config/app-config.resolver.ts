import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { DevicePlatform, PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';

import { AppConfigService } from './app-config.service';
import { AdminAppConfigOutput } from './dtos/admin-app-config.output';
import { AdminPublishLegalDocumentInput } from './dtos/admin-publish-legal-document.input';
import { AdminPublishLegalDocumentOutput } from './dtos/admin-publish-legal-document.output';
import { AdminUpdateAppConfigInput } from './dtos/admin-update-app-config.input';
import { AdminUpdateAppConfigOutput } from './dtos/admin-update-app-config.output';
import { AppStatusOutput } from './dtos/app-config.dto';
import { LegalDocumentInput } from './dtos/legal-document.input';
import { LegalDocumentOutput } from './dtos/legal-document.output';
import { LegalDocumentVersionsOutput } from './dtos/legal-document-versions.output';
import { LegalDocumentsService } from './legal-documents.service';

@Resolver()
export class AppConfigResolver {
  constructor(
    private readonly appConfig: AppConfigService,
    private readonly legal: LegalDocumentsService,
  ) {}

  /** Public, no sign-in: called at cold start and on foreground (APP-21). Frozen: old builds call it (ENG-58). */
  @Query(() => AppStatusOutput)
  appStatus(
    @Args('platform', { type: () => DevicePlatform }) platform: DevicePlatform,
    @Args('version') version: string,
  ): Promise<AppStatusOutput> {
    return this.appConfig.appStatus(platform, version);
  }

  /** Public; falls back to English when the locale has no published document. */
  @Query(() => LegalDocumentOutput)
  async legalDocument(@Args('input') input: LegalDocumentInput): Promise<LegalDocumentOutput> {
    return { document: await this.legal.current(input.type, input.locale) };
  }

  /** Public: the version each member must accept (Terms, Privacy) plus Community Guidelines. */
  @Query(() => LegalDocumentVersionsOutput)
  async legalDocumentVersions(): Promise<LegalDocumentVersionsOutput> {
    return { versions: await this.legal.currentVersions() };
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Query(() => AdminAppConfigOutput)
  async adminAppConfig(): Promise<AdminAppConfigOutput> {
    return { appConfig: await this.appConfig.current() };
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => AdminUpdateAppConfigOutput)
  async adminUpdateAppConfig(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminUpdateAppConfigInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminUpdateAppConfigOutput> {
    return { appConfig: await this.appConfig.update(user.id, input, meta) };
  }

  /** Publishing a new Terms or Privacy version makes every member accept again (APP-11). */
  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => AdminPublishLegalDocumentOutput)
  async adminPublishLegalDocument(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminPublishLegalDocumentInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminPublishLegalDocumentOutput> {
    return { document: await this.legal.publish(user.id, input, meta) };
  }
}
