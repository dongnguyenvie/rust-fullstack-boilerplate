import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import { MemberGuard, MemberGuardSkipConsent } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { AuthPayload } from '@modules/auth/member/member-auth.dto';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AccountDeletion, DataExport, ContactChangeRequest, Me, MemberIdentity } from './dtos/me.dto';
import {
  ConfirmBirthdayInput,
  ConfirmEmailChangeInput,
  ConfirmPhoneChangeInput,
  RequestPhoneChangeInput,
  DeleteAccountInput,
  IdentityIdInput,
  LinkAppleIdentityInput,
  LinkFacebookIdentityInput,
  LinkGoogleIdentityInput,
  RequestEmailChangeInput,
  RestoreAccountInput,
  UpdateLocaleInput,
  UpdateLocationInput,
  UpdateOnboardingInput,
} from './dtos/onboarding.input';
import { AccountDeletionService } from './services/account-deletion.service';
import { DataExportService } from './services/data-export.service';
import { IdentitiesService } from './services/identities.service';
import { UsersService } from './users.service';

@Resolver(() => Me)
export class UsersResolver {
  constructor(
    private readonly users: UsersService,
    private readonly identities: IdentitiesService,
    private readonly deletion: AccountDeletionService,
    private readonly dataExports: DataExportService,
  ) {}

  /** The signed-in member with `onboarding { completed, nextStep }` (PRO-2). */
  @MemberGuard()
  @Query(() => Me)
  me(@CurrentUser() user: MemberPrincipal) {
    return this.users.me(user.id);
  }

  @MemberGuard()
  @Mutation(() => Me)
  updateOnboarding(@CurrentUser() user: MemberPrincipal, @Args('input') input: UpdateOnboardingInput) {
    return this.users.updateOnboarding(user.id, input);
  }

  /** PRO-4: one-time; under 18 → `UNDERAGE` and the account is deleted. */
  @MemberGuard()
  @Mutation(() => Me)
  confirmBirthday(@CurrentUser() user: MemberPrincipal, @Args('input') input: ConfirmBirthdayInput) {
    return this.users.confirmBirthday(user.id, input.birthday);
  }

  @MemberGuard()
  @Mutation(() => Me)
  updateLocation(@CurrentUser() user: MemberPrincipal, @Args('input') input: UpdateLocationInput) {
    return this.users.updateLocation(user.id, input);
  }

  @MemberGuard()
  @Mutation(() => Me)
  completeOnboarding(@CurrentUser() user: MemberPrincipal) {
    return this.users.completeOnboarding(user.id);
  }

  @MemberGuard()
  @Mutation(() => Me)
  updateLocale(@CurrentUser() user: MemberPrincipal, @Args('input') input: UpdateLocaleInput) {
    return this.users.updateLocale(user.id, input.locale);
  }

  @MemberGuard()
  @Query(() => [MemberIdentity])
  myIdentities(@CurrentUser() user: MemberPrincipal) {
    return this.identities.myIdentities(user.id);
  }

  /** ACC-21. Email is added or replaced through requestEmailChange / confirmEmailChange (ACC-48). */
  @MemberGuard()
  @Mutation(() => MemberIdentity)
  linkGoogleIdentity(@CurrentUser() user: MemberPrincipal, @Args('input') input: LinkGoogleIdentityInput) {
    return this.identities.linkGoogle(user.id, input.idToken);
  }

  @MemberGuard()
  @Mutation(() => MemberIdentity)
  linkFacebookIdentity(@CurrentUser() user: MemberPrincipal, @Args('input') input: LinkFacebookIdentityInput) {
    return this.identities.linkFacebook(user.id, input.token, input.kind, input.nonce);
  }

  @MemberGuard()
  @Mutation(() => MemberIdentity)
  linkAppleIdentity(@CurrentUser() user: MemberPrincipal, @Args('input') input: LinkAppleIdentityInput) {
    return this.identities.linkApple(user.id, input.identityToken, input.rawNonce, input.authorizationCode);
  }

  /** ACC-22: `LAST_IDENTITY` when it is the only one. */
  @MemberGuard()
  @Mutation(() => Boolean)
  unlinkIdentity(@CurrentUser() user: MemberPrincipal, @Args('input') input: IdentityIdInput) {
    return this.identities.unlinkIdentity(user.id, input.id);
  }

  @MemberGuard()
  @Mutation(() => ContactChangeRequest)
  requestEmailChange(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: RequestEmailChangeInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.identities.requestEmailChange(user.id, input.newEmail, input.locale, meta.ip ?? 'unknown');
  }

  /** Returns the new email. */
  @MemberGuard()
  @Mutation(() => String)
  confirmEmailChange(@CurrentUser() user: MemberPrincipal, @Args('input') input: ConfirmEmailChangeInput) {
    return this.identities.confirmEmailChange(user.id, input.code);
  }

  /** ACC-157 / ACC-158: links the first phone number, or changes it; the code goes to the new number. */
  @MemberGuard()
  @Mutation(() => ContactChangeRequest)
  requestPhoneChange(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: RequestPhoneChangeInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.identities.requestPhoneChange(user.id, input.newPhone, input.country, input.locale, meta.ip ?? 'unknown');
  }

  /** Returns the new number in E.164. */
  @MemberGuard()
  @Mutation(() => String)
  confirmPhoneChange(@CurrentUser() user: MemberPrincipal, @Args('input') input: ConfirmPhoneChangeInput) {
    return this.identities.confirmPhoneChange(user.id, input.code);
  }

  /** ACC-145: the latest export, or null. */
  @MemberGuard()
  @Query(() => DataExport, { nullable: true })
  myDataExport(@CurrentUser() user: MemberPrincipal) {
    return this.dataExports.latest(user.id);
  }

  /** ACC-140: `EXPORT_RATE_LIMITED` within 24 hours of the last request. */
  @MemberGuard()
  @Mutation(() => DataExport)
  requestDataExport(@CurrentUser() user: MemberPrincipal) {
    return this.dataExports.request(user.id);
  }

  /** ACC-143: a storage URL valid 5 minutes. */
  @MemberGuard()
  @Mutation(() => String)
  downloadDataExport(@CurrentUser() user: MemberPrincipal, @Args('id', { type: () => ID }) id: string) {
    return this.dataExports.downloadUrl(user.id, id);
  }

  /** ACC-60. Open before consent (ACC-27). */
  @MemberGuardSkipConsent()
  @Mutation(() => AccountDeletion)
  deleteAccount(
    @CurrentUser() user: MemberPrincipal,
    @Args('input', { type: () => DeleteAccountInput, nullable: true }) input?: DeleteAccountInput,
  ) {
    return this.deletion.deleteAccount(user.id, input?.reason);
  }

  /** ACC-62: no session yet; the restore token from the sign-in error proves the identity. */
  @PublicRateLimit('member.restoreAccount')
  @Mutation(() => AuthPayload)
  restoreAccount(@Args('input') input: RestoreAccountInput, @ClientMetaParam() meta: ClientMeta) {
    return this.deletion.restoreAccount(input.restoreToken, input.device, meta);
  }
}
