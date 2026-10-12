import { Field, ObjectType } from '@nestjs/graphql';
import { MemberIdentity } from './me.dto';

@ObjectType()
export class LinkAppleIdentityOutput {
  @Field(() => MemberIdentity) identity: MemberIdentity;
}
