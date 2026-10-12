import { Field, ObjectType } from '@nestjs/graphql';
import { MemberIdentity } from './me.dto';

@ObjectType()
export class MyIdentitiesOutput {
  @Field(() => [MemberIdentity]) identities: MemberIdentity[];
}
