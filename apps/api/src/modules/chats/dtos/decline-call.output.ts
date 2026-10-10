import { Field, ObjectType } from '@nestjs/graphql';
import { Call } from './call.dto';

@ObjectType()
export class DeclineCallOutput {
  @Field(() => Call) call: Call;
}
