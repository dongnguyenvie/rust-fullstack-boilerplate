import { Field, ObjectType } from '@nestjs/graphql';
import { MyVerification } from './verification.dto';

@ObjectType()
export class SubmitVerificationOutput {
  @Field(() => MyVerification)
  verification: MyVerification;
}
