import { Field, ObjectType } from '@nestjs/graphql';
import { AuthPayload } from '@modules/auth';

@ObjectType()
export class RestoreAccountOutput {
  @Field(() => AuthPayload) session: AuthPayload;
}
