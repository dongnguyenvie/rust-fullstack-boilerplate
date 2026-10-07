import { Field, ObjectType } from '@nestjs/graphql';
import { AuthPayload } from '../member-auth.dto';

@ObjectType()
export class SignInWithAppleOutput {
  @Field(() => AuthPayload) session: AuthPayload;
}
