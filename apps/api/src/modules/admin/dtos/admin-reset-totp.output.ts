import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAccountModel } from './admin-accounts.dto';

@ObjectType()
export class AdminResetTotpOutput {
  @Field(() => AdminAccountModel)
  account: AdminAccountModel;
}
