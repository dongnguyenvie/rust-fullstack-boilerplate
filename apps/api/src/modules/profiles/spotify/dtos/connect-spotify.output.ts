import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class ConnectSpotifyOutput {
  /** Open in a browser (PRO-160). */
  @Field()
  url: string;
}
