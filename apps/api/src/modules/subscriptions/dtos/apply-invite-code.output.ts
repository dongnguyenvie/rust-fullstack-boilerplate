import { Field, ObjectType } from '@nestjs/graphql';
import { MyInvite } from './referral.dto';

@ObjectType()
export class ApplyInviteCodeOutput {
  @Field(() => MyInvite) invite: MyInvite;
}
