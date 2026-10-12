import { Field, ObjectType } from '@nestjs/graphql';
import { AccountDeletion } from './me.dto';

@ObjectType()
export class DeleteAccountOutput {
  @Field(() => AccountDeletion) deletion: AccountDeletion;
}
