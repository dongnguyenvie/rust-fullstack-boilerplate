import { Field, ObjectType } from '@nestjs/graphql';
import { MySpotify } from './spotify.dto';

@ObjectType()
export class SetSpotifyAnthemOutput {
  @Field(() => MySpotify)
  spotify: MySpotify;
}
