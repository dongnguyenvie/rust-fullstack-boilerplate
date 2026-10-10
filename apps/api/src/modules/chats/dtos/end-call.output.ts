import { Field, ObjectType } from '@nestjs/graphql';
import { Call } from './call.dto';

@ObjectType()
export class EndCallOutput {
  @Field(() => Call) call: Call;
}
