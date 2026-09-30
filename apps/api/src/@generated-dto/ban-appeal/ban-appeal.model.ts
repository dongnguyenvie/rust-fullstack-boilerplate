import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ModerationAction } from '../moderation-action/moderation-action.model';

@ObjectType()
export class BanAppeal {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  /**
   * The sanction appealed; one appeal per action.
   */
  @Field(() => String, { description: 'The sanction appealed; one appeal per action.', nullable: false })
  actionId!: string;

  /**
   * BAN | SUSPEND (copied from the action).
   */
  @Field(() => String, { description: 'BAN | SUSPEND (copied from the action).', nullable: false })
  sanctionType!: string;

  @Field(() => String, { nullable: false })
  message!: string;

  /**
   * en | vi: the language the member wrote in, for the outcome mail.
   */
  @Field(() => String, {
    defaultValue: 'en',
    description: 'en | vi: the language the member wrote in, for the outcome mail.',
    nullable: false,
  })
  locale!: string;

  /**
   * PENDING | UPHELD | OVERTURNED
   */
  @Field(() => String, {
    defaultValue: 'PENDING',
    description: 'PENDING | UPHELD | OVERTURNED',
    nullable: false,
  })
  status!: string;

  /**
   * Moderator's internal note (MOD-85), never shown to the member.
   */
  @Field(() => String, {
    description: "Moderator's internal note (MOD-85), never shown to the member.",
    nullable: true,
  })
  note!: string | null;

  @Field(() => String, { nullable: true })
  decidedBy!: string | null;

  @Field(() => Date, { nullable: true })
  decidedAt!: Date | null;

  @Field(() => String, { nullable: true })
  ip!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => ModerationAction, { nullable: false })
  action?: ModerationAction;
}
