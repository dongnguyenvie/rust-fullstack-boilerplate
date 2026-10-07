import { Field, ObjectType } from '@nestjs/graphql';
import { MemberSession } from '../member-auth.dto';

@ObjectType()
export class MySessionsOutput {
  @Field(() => [MemberSession]) sessions: MemberSession[];
}
