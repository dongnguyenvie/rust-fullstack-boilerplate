import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAccountModel } from './admin-accounts.dto';

@ObjectType()
export class AdminCreateAccountOutput {
  @Field(() => AdminAccountModel)
  account: AdminAccountModel;

  /** Shown once; the admin must change it at first sign-in. */
  @Field()
  temporaryPassword: string;

  /** False when the invite mail could not be queued: hand the password over yourself. */
  @Field()
  inviteEmailQueued: boolean;
}
