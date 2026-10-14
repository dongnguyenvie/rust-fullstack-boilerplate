import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { UserFlagType } from '@repo/core';
import { ModerationPriority } from '@repo/core';
import { GraphQLJSON } from 'graphql-type-json';
import { UserFlagResolution } from '@modules/safety/safety.constants';

@ObjectType()
export class UserFlag {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => UserFlagType, { nullable: false })
  type!: string;

  @Field(() => ModerationPriority, { defaultValue: 'NORMAL', nullable: false })
  priority!: string;

  @Field(() => GraphQLJSON, { nullable: true })
  details!: any | null;

  /**
   * Set by moderation.
   */
  @Field(() => UserFlagResolution, { description: 'Set by moderation.', nullable: true })
  resolution!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: true })
  resolvedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
