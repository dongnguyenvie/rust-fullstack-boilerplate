import { Field, ObjectType } from '@nestjs/graphql';
import { MyVerification } from './verification.dto';

@ObjectType()
export class MyVerificationOutput {
  @Field(() => MyVerification)
  verification: MyVerification;
}
