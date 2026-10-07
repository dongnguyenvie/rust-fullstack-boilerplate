import { Field, ObjectType } from '@nestjs/graphql';
import { AuthPayload } from '../member-auth.dto';

@ObjectType()
export class SignInWithGoogleOutput {
  @Field(() => AuthPayload) session: AuthPayload;
}
