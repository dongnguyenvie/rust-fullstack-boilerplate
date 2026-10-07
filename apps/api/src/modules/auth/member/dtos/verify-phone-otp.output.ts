import { Field, ObjectType } from '@nestjs/graphql';
import { AuthPayload } from '../member-auth.dto';

@ObjectType()
export class VerifyPhoneOtpOutput {
  @Field(() => AuthPayload) session: AuthPayload;
}
