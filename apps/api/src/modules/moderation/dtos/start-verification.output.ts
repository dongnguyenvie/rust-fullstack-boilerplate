import { Field, ObjectType } from '@nestjs/graphql';
import { VerificationStart } from './verification.dto';

@ObjectType()
export class StartVerificationOutput {
  @Field(() => VerificationStart)
  request: VerificationStart;
}
