import { Field, ObjectType } from '@nestjs/graphql';
import { Call } from './call.dto';

@ObjectType()
export class JoinCallOutput {
  @Field(() => Call) call: Call;
}
