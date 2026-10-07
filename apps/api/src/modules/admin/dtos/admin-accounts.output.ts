import { Field, ObjectType } from '@nestjs/graphql';
import { AdminAccountModel } from './admin-accounts.dto';

@ObjectType()
export class AdminAccountsOutput {
  @Field(() => [AdminAccountModel])
  accounts: AdminAccountModel[];
}
