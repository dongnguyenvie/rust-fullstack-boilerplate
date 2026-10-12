import { Field, ObjectType } from '@nestjs/graphql';
import { MySpotify } from './spotify.dto';

/** PRO-165: Spotify only; Instagram was dropped (PRO-170). */
@ObjectType()
export class MyConnectedAccountsOutput {
  @Field(() => MySpotify, { nullable: true })
  spotify: MySpotify | null;
}
