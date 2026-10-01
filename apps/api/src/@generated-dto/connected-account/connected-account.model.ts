import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { HideField } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-type-json';

@ObjectType()
export class ConnectedAccount {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  /**
   * SPOTIFY
   */
  @Field(() => String, { description: 'SPOTIFY', nullable: false })
  provider!: string;

  @Field(() => String, { nullable: false })
  externalId!: string;

  @Field(() => String, { nullable: true })
  displayName!: string | null;

  @HideField()
  accessToken!: string;

  @HideField()
  refreshToken!: string | null;

  @Field(() => Date, { nullable: false })
  tokenExpiresAt!: Date;

  @Field(() => [String], { nullable: true })
  scopes!: Array<string>;

  /**
   * [{ id, name, imageUrl }], at most 10 (PRO-161).
   */
  @Field(() => GraphQLJSON, {
    defaultValue: '[]',
    description: '[{ id, name, imageUrl }], at most 10 (PRO-161).',
    nullable: false,
  })
  topArtists!: any;

  /**
   * { id, title, artists, imageUrl, previewUrl } or null.
   */
  @Field(() => GraphQLJSON, {
    description: '{ id, title, artists, imageUrl, previewUrl } or null.',
    nullable: true,
  })
  anthem!: any | null;

  @Field(() => Date, { nullable: false })
  refreshedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
