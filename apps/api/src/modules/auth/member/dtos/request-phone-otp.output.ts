import { Field, ObjectType } from '@nestjs/graphql';
import { OtpChallenge } from '../member-auth.dto';

@ObjectType()
export class RequestPhoneOtpOutput {
  @Field(() => OtpChallenge) challenge: OtpChallenge;
}
