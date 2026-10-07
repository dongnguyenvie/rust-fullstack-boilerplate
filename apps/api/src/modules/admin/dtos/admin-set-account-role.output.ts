import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAccountModel } from './admin-accounts.dto';

@ObjectType()
export class AdminSetAccountRoleOutput {
  @Field(() => AdminAccountModel)
  account: AdminAccountModel;
}
