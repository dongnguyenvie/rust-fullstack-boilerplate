import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAccountModel } from './admin-accounts.dto';

@ObjectType()
export class AdminDisableAccountOutput {
  @Field(() => AdminAccountModel)
  account: AdminAccountModel;
}
