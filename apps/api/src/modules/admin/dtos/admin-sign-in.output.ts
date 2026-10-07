import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminSignInOutput {
  /** Always true: TOTP is mandatory (ACC-82). */
  @Field()
  totpRequired: boolean;

  /** True when the admin has no authenticator yet: call adminSetupTotp then adminConfirmTotp. */
  @Field()
  totpSetupRequired: boolean;

  /** Five-minute token for adminVerifyTotp / adminSetupTotp / adminConfirmTotp. */
  @Field()
  challengeId: string;
}
