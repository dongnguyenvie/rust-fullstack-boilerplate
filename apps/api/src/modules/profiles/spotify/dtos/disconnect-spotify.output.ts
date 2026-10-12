import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class DisconnectSpotifyOutput {
  @Field()
  ok: boolean;
}
