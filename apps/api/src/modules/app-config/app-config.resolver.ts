import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { DevicePlatform, PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { LegalDocumentType, LegalLocale } from './app-config.constants';
import { AppConfigService } from './app-config.service';
import { AppConfigOutput, AppStatusOutput, UpdateAppConfigInput } from './dtos/app-config.dto';
import { LegalDocumentOutput, LegalDocumentVersionOutput, PublishLegalDocumentInput } from './dtos/legal-document.dto';
import { LegalDocumentsService } from './legal-documents.service';

@Resolver()
export class AppConfigResolver {
  constructor(
    private readonly appConfig: AppConfigService,
    private readonly legal: LegalDocumentsService,
  ) {}

  /** Public, no sign-in: called at cold start and on foreground (APP-21). */
  @Query(() => AppStatusOutput)
  appStatus(
    @Args('platform', { type: () => DevicePlatform }) platform: DevicePlatform,
    @Args('version') version: string,
  ): Promise<AppStatusOutput> {
    return this.appConfig.appStatus(platform, version);
  }

  /** Public; falls back to English when the locale has no published document. */
  @Query(() => LegalDocumentOutput, { nullable: true })
  legalDocument(
    @Args('type', { type: () => LegalDocumentType }) type: LegalDocumentType,
    @Args('locale', { type: () => LegalLocale, defaultValue: LegalLocale.EN }) locale: LegalLocale,
  ): Promise<LegalDocumentOutput | null> {
    return this.legal.current(type, locale);
  }

  /** Public: the version each member must accept (Terms, Privacy) plus Community Guidelines. */
  @Query(() => [LegalDocumentVersionOutput])
  legalDocumentVersions(): Promise<LegalDocumentVersionOutput[]> {
    return this.legal.currentVersions();
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Query(() => AppConfigOutput)
  adminAppConfig(): Promise<AppConfigOutput> {
    return this.appConfig.current();
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => AppConfigOutput)
  updateAppConfig(
    @CurrentUser() user: { id: string },
    @Args('input') input: UpdateAppConfigInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AppConfigOutput> {
    return this.appConfig.update(user.id, input, meta);
  }

  /** Publishing a new Terms or Privacy version makes every member accept again (APP-11). */
  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => LegalDocumentOutput)
  publishLegalDocument(
    @CurrentUser() user: { id: string },
    @Args('input') input: PublishLegalDocumentInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<LegalDocumentOutput> {
    return this.legal.publish(user.id, input, meta);
  }
}
