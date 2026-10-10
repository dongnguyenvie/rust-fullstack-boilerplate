import { Field, ObjectType } from '@nestjs/graphql';
import { Call } from './call.dto';

@ObjectType()
export class StartCallOutput {
  @Field(() => Call) call: Call;
}
