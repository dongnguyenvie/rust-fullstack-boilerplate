import { Field, ObjectType } from '@nestjs/graphql';
import { OtpChallenge } from '../member-auth.dto';

@ObjectType()
export class RequestEmailOtpOutput {
  @Field(() => OtpChallenge) challenge: OtpChallenge;
}
