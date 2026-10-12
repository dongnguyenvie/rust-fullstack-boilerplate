import { Field, ObjectType } from '@nestjs/graphql';
import { SpotifyTrackModel } from './spotify.dto';

@ObjectType()
export class SearchSpotifyTracksOutput {
  @Field(() => [SpotifyTrackModel])
  tracks: SpotifyTrackModel[];
}
