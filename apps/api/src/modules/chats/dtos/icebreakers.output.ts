import { Field, ObjectType } from '@nestjs/graphql';
import { Icebreaker } from './chat.dto';

@ObjectType()
export class IcebreakersOutput {
  @Field(() => [Icebreaker]) icebreakers: Icebreaker[];
}
