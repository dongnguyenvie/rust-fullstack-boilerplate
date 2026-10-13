import { Field, ObjectType } from '@nestjs/graphql';
import { MyInvite } from './referral.dto';

@ObjectType()
export class MyInviteOutput {
  @Field(() => MyInvite) invite: MyInvite;
}
