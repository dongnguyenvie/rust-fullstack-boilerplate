import { Field, ObjectType } from '@nestjs/graphql';
import { AuthPayload } from '../../dtos/member-auth.dto';

@ObjectType()
export class SignInWithGoogleOutput {
  @Field(() => AuthPayload) session: AuthPayload;
}
