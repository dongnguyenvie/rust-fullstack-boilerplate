import { Field, ObjectType } from '@nestjs/graphql';
import { MemberIdentity } from './me.dto';

@ObjectType()
export class LinkGoogleIdentityOutput {
  @Field(() => MemberIdentity) identity: MemberIdentity;
}
