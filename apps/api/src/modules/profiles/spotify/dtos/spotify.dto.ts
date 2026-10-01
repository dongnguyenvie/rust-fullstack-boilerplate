import { Field, ID, InputType, ObjectType, registerEnumType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, Length, MaxLength } from 'class-validator';

/** PRO-160: where the callback sends the member back to. */
export enum OAuthClient {
  MOBILE = 'MOBILE',
  WEB = 'WEB',
}

registerEnumType(OAuthClient, { name: 'OAuthClient', description: 'App that started an account connection (PRO-160)' });

@ObjectType()
export class SpotifyArtistOutput {
  @Field(() => ID) id: string;
  @Field() name: string;
  @Field(() => String, { nullable: true }) imageUrl: string | null;
  /** PRO-165: built by the server from the id. */
  @Field() spotifyUrl: string;
}

@ObjectType()
export class SpotifyTrackOutput {
  @Field(() => ID) id: string;
  @Field() title: string;
  @Field(() => [String]) artists: string[];
  @Field(() => String, { nullable: true }) imageUrl: string | null;
  /** 30 s preview when Spotify gives one. */
  @Field(() => String, { nullable: true }) previewUrl: string | null;
  @Field() spotifyUrl: string;
}

/** What other members see (PRO-161, PRO-165): the first 6 artists and the anthem. */
@ObjectType()
export class PublicSpotify {
  @Field(() => [SpotifyArtistOutput]) topArtists: SpotifyArtistOutput[];
  @Field(() => SpotifyTrackOutput, { nullable: true }) anthem: SpotifyTrackOutput | null;
}

@ObjectType()
export class MySpotify {
  @Field(() => String, { nullable: true }) displayName: string | null;
  @Field(() => [SpotifyArtistOutput]) topArtists: SpotifyArtistOutput[];
  @Field(() => SpotifyTrackOutput, { nullable: true }) anthem: SpotifyTrackOutput | null;
  @Field(() => Date) connectedAt: Date;
}

/** PRO-165: Spotify only; Instagram was dropped (PRO-170). */
@ObjectType()
export class ConnectedAccountsOutput {
  @Field(() => MySpotify, { nullable: true }) spotify: MySpotify | null;
}

@ObjectType()
export class SpotifyConnectOutput {
  /** Open in a browser (PRO-160). */
  @Field() url: string;
}

@InputType()
export class SearchSpotifyTracksInput {
  @Field() @IsString() @Length(1, 100) query: string;
}

@InputType()
export class SetSpotifyAnthemInput {
  /** Null clears the anthem. */
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(64) trackId?: string | null;
}

@InputType()
export class ConnectSpotifyInput {
  @Field(() => OAuthClient) @IsEnum(OAuthClient) client: OAuthClient;
}
