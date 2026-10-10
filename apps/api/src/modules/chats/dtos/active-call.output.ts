import { Field, ObjectType } from '@nestjs/graphql';
import { Call } from './call.dto';

@ObjectType()
export class ActiveCallOutput {
  @Field(() => Call, { nullable: true }) call: Call | null;
}
