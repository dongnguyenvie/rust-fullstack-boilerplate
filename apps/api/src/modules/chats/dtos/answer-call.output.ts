import { Field, ObjectType } from '@nestjs/graphql';
import { Call } from './call.dto';

@ObjectType()
export class AnswerCallOutput {
  @Field(() => Call) call: Call;
}
