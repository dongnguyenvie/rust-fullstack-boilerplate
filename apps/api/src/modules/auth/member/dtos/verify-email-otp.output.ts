import { Field, ObjectType } from '@nestjs/graphql';
import { AuthPayload } from '../member-auth.dto';

@ObjectType()
export class VerifyEmailOtpOutput {
  @Field(() => AuthPayload) session: AuthPayload;
}
