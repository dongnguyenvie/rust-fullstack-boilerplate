import { Field, ObjectType } from '@nestjs/graphql';
import { AuthPayload } from '@modules/auth/member/member-auth.dto';

@ObjectType()
export class RestoreAccountOutput {
  @Field(() => AuthPayload) session: AuthPayload;
}
