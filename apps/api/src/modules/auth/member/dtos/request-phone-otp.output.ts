import { Field, ObjectType } from '@nestjs/graphql';
import { OtpChallenge } from '../../dtos/member-auth.dto';

@ObjectType()
export class RequestPhoneOtpOutput {
  @Field(() => OtpChallenge) challenge: OtpChallenge;
  /** ACC-152: the number the code went to, normalised to E.164 (`+84912345678`). */
  @Field(() => String) phone: string;
}
