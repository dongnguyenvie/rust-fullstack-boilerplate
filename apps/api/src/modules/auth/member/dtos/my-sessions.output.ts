import { Field, ObjectType } from '@nestjs/graphql';
import { MemberSession } from '../../dtos/member-auth.dto';

@ObjectType()
export class MySessionsOutput {
  @Field(() => [MemberSession]) sessions: MemberSession[];
}
