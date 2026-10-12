import { Field, ObjectType } from '@nestjs/graphql';
import { SpotifyTrackModel } from './spotify.dto';

@ObjectType()
export class SpotifyTopTracksOutput {
  @Field(() => [SpotifyTrackModel])
  tracks: SpotifyTrackModel[];
}
