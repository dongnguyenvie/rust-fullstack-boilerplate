import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import { MemberGuard, MemberGuardSkipConsent } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { CompleteOnboardingOutput } from './dtos/complete-onboarding.output';
import { ConfirmBirthdayInput } from './dtos/confirm-birthday.input';
import { ConfirmBirthdayOutput } from './dtos/confirm-birthday.output';
import { ConfirmEmailChangeInput } from './dtos/confirm-email-change.input';
import { ConfirmEmailChangeOutput } from './dtos/confirm-email-change.output';
import { ConfirmPhoneChangeInput } from './dtos/confirm-phone-change.input';
import { ConfirmPhoneChangeOutput } from './dtos/confirm-phone-change.output';
import { DeleteAccountInput } from './dtos/delete-account.input';
import { DeleteAccountOutput } from './dtos/delete-account.output';
import { DownloadDataExportInput } from './dtos/download-data-export.input';
import { DownloadDataExportOutput } from './dtos/download-data-export.output';
import { LinkAppleIdentityInput } from './dtos/link-apple-identity.input';
import { LinkAppleIdentityOutput } from './dtos/link-apple-identity.output';
import { LinkFacebookIdentityInput } from './dtos/link-facebook-identity.input';
import { LinkFacebookIdentityOutput } from './dtos/link-facebook-identity.output';
import { LinkGoogleIdentityInput } from './dtos/link-google-identity.input';
import { LinkGoogleIdentityOutput } from './dtos/link-google-identity.output';
import { MeOutput } from './dtos/me.output';
import { MyDataExportOutput } from './dtos/my-data-export.output';
import { MyIdentitiesOutput } from './dtos/my-identities.output';
import { RequestDataExportOutput } from './dtos/request-data-export.output';
import { RequestEmailChangeInput } from './dtos/request-email-change.input';
import { RequestEmailChangeOutput } from './dtos/request-email-change.output';
import { RequestPhoneChangeInput } from './dtos/request-phone-change.input';
import { RequestPhoneChangeOutput } from './dtos/request-phone-change.output';
import { RestoreAccountInput } from './dtos/restore-account.input';
import { RestoreAccountOutput } from './dtos/restore-account.output';
import { UnlinkIdentityInput } from './dtos/unlink-identity.input';
import { UnlinkIdentityOutput } from './dtos/unlink-identity.output';
import { UpdateLocaleInput } from './dtos/update-locale.input';
import { UpdateLocaleOutput } from './dtos/update-locale.output';
import { UpdateLocationInput } from './dtos/update-location.input';
import { UpdateLocationOutput } from './dtos/update-location.output';
import { UpdateOnboardingInput } from './dtos/update-onboarding.input';
import { UpdateOnboardingOutput } from './dtos/update-onboarding.output';
import { AccountDeletionService } from './services/account-deletion.service';
import { DataExportService } from './services/data-export.service';
import { IdentitiesService } from './services/identities.service';
import { UsersService } from './users.service';

@Resolver()
export class UsersResolver {
  constructor(
    private readonly users: UsersService,
    private readonly identities: IdentitiesService,
    private readonly deletion: AccountDeletionService,
    private readonly dataExports: DataExportService,
  ) {}

  /** The signed-in member with `onboarding { completed, nextStep }` (PRO-2). */
  @MemberGuard()
  @Query(() => MeOutput)
  async me(@CurrentUser() user: MemberPrincipal): Promise<MeOutput> {
    return { me: await this.users.me(user.id) };
  }

  @MemberGuard()
  @Mutation(() => UpdateOnboardingOutput)
  async updateOnboarding(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UpdateOnboardingInput,
  ): Promise<UpdateOnboardingOutput> {
    return { me: await this.users.updateOnboarding(user.id, input) };
  }

  /** PRO-4: one-time; under 18 → `UNDERAGE` and the account is deleted. */
  @MemberGuard()
  @Mutation(() => ConfirmBirthdayOutput)
  async confirmBirthday(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ConfirmBirthdayInput,
  ): Promise<ConfirmBirthdayOutput> {
    return { me: await this.users.confirmBirthday(user.id, input.birthday) };
  }

  @MemberGuard()
  @Mutation(() => UpdateLocationOutput)
  async updateLocation(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UpdateLocationInput,
  ): Promise<UpdateLocationOutput> {
    return { me: await this.users.updateLocation(user.id, input) };
  }

  @MemberGuard()
  @Mutation(() => CompleteOnboardingOutput)
  async completeOnboarding(@CurrentUser() user: MemberPrincipal): Promise<CompleteOnboardingOutput> {
    return { me: await this.users.completeOnboarding(user.id) };
  }

  @MemberGuard()
  @Mutation(() => UpdateLocaleOutput)
  async updateLocale(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UpdateLocaleInput,
  ): Promise<UpdateLocaleOutput> {
    return { me: await this.users.updateLocale(user.id, input.locale) };
  }

  @MemberGuard()
  @Query(() => MyIdentitiesOutput)
  async myIdentities(@CurrentUser() user: MemberPrincipal): Promise<MyIdentitiesOutput> {
    return { identities: await this.identities.myIdentities(user.id) };
  }

  /** ACC-21. Email is added or replaced through requestEmailChange / confirmEmailChange (ACC-48). */
  @MemberGuard()
  @Mutation(() => LinkGoogleIdentityOutput)
  async linkGoogleIdentity(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: LinkGoogleIdentityInput,
  ): Promise<LinkGoogleIdentityOutput> {
    return { identity: await this.identities.linkGoogle(user.id, input.idToken) };
  }

  @MemberGuard()
  @Mutation(() => LinkFacebookIdentityOutput)
  async linkFacebookIdentity(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: LinkFacebookIdentityInput,
  ): Promise<LinkFacebookIdentityOutput> {
    return { identity: await this.identities.linkFacebook(user.id, input.token, input.kind, input.nonce) };
  }

  @MemberGuard()
  @Mutation(() => LinkAppleIdentityOutput)
  async linkAppleIdentity(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: LinkAppleIdentityInput,
  ): Promise<LinkAppleIdentityOutput> {
    return {
      identity: await this.identities.linkApple(
        user.id,
        input.identityToken,
        input.rawNonce,
        input.authorizationCode,
      ),
    };
  }

  /** ACC-22: `LAST_IDENTITY` when it is the only one. */
  @MemberGuard()
  @Mutation(() => UnlinkIdentityOutput)
  async unlinkIdentity(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UnlinkIdentityInput,
  ): Promise<UnlinkIdentityOutput> {
    await this.identities.unlinkIdentity(user.id, input.id);
    return { ok: true };
  }

  @MemberGuard()
  @Mutation(() => RequestEmailChangeOutput)
  async requestEmailChange(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: RequestEmailChangeInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<RequestEmailChangeOutput> {
    return {
      request: await this.identities.requestEmailChange(
        user.id,
        input.newEmail,
        input.locale,
        meta.ip ?? 'unknown',
      ),
    };
  }

  /** Returns the new email. */
  @MemberGuard()
  @Mutation(() => ConfirmEmailChangeOutput)
  async confirmEmailChange(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ConfirmEmailChangeInput,
  ): Promise<ConfirmEmailChangeOutput> {
    return { email: await this.identities.confirmEmailChange(user.id, input.code) };
  }

  /** ACC-157 / ACC-158: links the first phone number, or changes it; the code goes to the new number. */
  @MemberGuard()
  @Mutation(() => RequestPhoneChangeOutput)
  async requestPhoneChange(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: RequestPhoneChangeInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<RequestPhoneChangeOutput> {
    return {
      request: await this.identities.requestPhoneChange(
        user.id,
        input.newPhone,
        input.country,
        input.locale,
        meta.ip ?? 'unknown',
      ),
    };
  }

  /** Returns the new number in E.164. */
  @MemberGuard()
  @Mutation(() => ConfirmPhoneChangeOutput)
  async confirmPhoneChange(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ConfirmPhoneChangeInput,
  ): Promise<ConfirmPhoneChangeOutput> {
    return { phone: await this.identities.confirmPhoneChange(user.id, input.code) };
  }

  /** ACC-145: the latest export, or null. */
  @MemberGuard()
  @Query(() => MyDataExportOutput)
  async myDataExport(@CurrentUser() user: MemberPrincipal): Promise<MyDataExportOutput> {
    return { dataExport: (await this.dataExports.latest(user.id)) as MyDataExportOutput['dataExport'] };
  }

  /** ACC-140: `EXPORT_RATE_LIMITED` within 24 hours of the last request. */
  @MemberGuard()
  @Mutation(() => RequestDataExportOutput)
  async requestDataExport(@CurrentUser() user: MemberPrincipal): Promise<RequestDataExportOutput> {
    return { dataExport: (await this.dataExports.request(user.id)) as RequestDataExportOutput['dataExport'] };
  }

  /** ACC-143: a storage URL valid 5 minutes. */
  @MemberGuard()
  @Mutation(() => DownloadDataExportOutput)
  async downloadDataExport(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: DownloadDataExportInput,
  ): Promise<DownloadDataExportOutput> {
    return { url: await this.dataExports.downloadUrl(user.id, input.id) };
  }

  /** ACC-60. Open before consent (ACC-27). */
  @MemberGuardSkipConsent()
  @Mutation(() => DeleteAccountOutput)
  async deleteAccount(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: DeleteAccountInput,
  ): Promise<DeleteAccountOutput> {
    return { deletion: await this.deletion.deleteAccount(user.id, input.reason) };
  }

  /** ACC-62: no session yet; the restore token from the sign-in error proves the identity. */
  @PublicRateLimit('member.restoreAccount')
  @Mutation(() => RestoreAccountOutput)
  async restoreAccount(
    @Args('input') input: RestoreAccountInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<RestoreAccountOutput> {
    return { session: await this.deletion.restoreAccount(input.restoreToken, input.device, meta) };
  }
}
