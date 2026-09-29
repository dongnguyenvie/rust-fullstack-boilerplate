import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-type-json';

@ObjectType()
export class UserFlag {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  /**
   * LIKE_EVERYONE | RATE_LIMITED | AUTO_HIDDEN | PHOTO_REJECTIONS | OFFENSIVE_MESSAGES
   */
  @Field(() => String, {
    description: 'LIKE_EVERYONE | RATE_LIMITED | AUTO_HIDDEN | PHOTO_REJECTIONS | OFFENSIVE_MESSAGES',
    nullable: false,
  })
  type!: string;

  /**
   * NORMAL | URGENT
   */
  @Field(() => String, { defaultValue: 'NORMAL', description: 'NORMAL | URGENT', nullable: false })
  priority!: string;

  @Field(() => GraphQLJSON, { nullable: true })
  details!: any | null;

  /**
   * CLEAR | WARN | SUSPEND | BAN | RESTORE | DISMISS, set by moderation.
   */
  @Field(() => String, {
    description: 'CLEAR | WARN | SUSPEND | BAN | RESTORE | DISMISS, set by moderation.',
    nullable: true,
  })
  resolution!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: true })
  resolvedAt!: Date | null;
}
