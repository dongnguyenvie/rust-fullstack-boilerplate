import { Field, ObjectType } from '@nestjs/graphql';
import { OtpChallenge } from '../../dtos/member-auth.dto';

@ObjectType()
export class RequestEmailOtpOutput {
  @Field(() => OtpChallenge) challenge: OtpChallenge;
}
