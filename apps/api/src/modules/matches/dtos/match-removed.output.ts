import { Field, ID, ObjectType } from '@nestjs/graphql';

/** Realtime: the match ended; carries no reason and no actor (MAT-31). */
@ObjectType()
export class MatchRemovedOutput {
  @Field(() => ID) matchId: string;
}
