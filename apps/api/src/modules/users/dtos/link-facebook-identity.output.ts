import { Field, ObjectType } from '@nestjs/graphql';
import { MemberIdentity } from './me.dto';

@ObjectType()
export class LinkFacebookIdentityOutput {
  @Field(() => MemberIdentity) identity: MemberIdentity;
}
