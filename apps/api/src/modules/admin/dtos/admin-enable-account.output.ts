import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAccountModel } from './admin-accounts.dto';

@ObjectType()
export class AdminEnableAccountOutput {
  @Field(() => AdminAccountModel)
  account: AdminAccountModel;
}
