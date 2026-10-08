import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ModerationActionType } from '@modules/moderation/moderation.constants';
import { ClearableField } from '@modules/moderation/moderation.constants';
import { BanEntry } from '../ban-entry/ban-entry.model';
import { BanAppeal } from '../ban-appeal/ban-appeal.model';
import { ModerationActionCount } from './moderation-action-count.output';

@ObjectType()
export class ModerationAction {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => ModerationActionType, { nullable: false })
  type!: string;

  /**
   * CLEAR_CONTENT only: the profile field that was blanked (BIO, JOB_TITLE, COMPANY, SCHOOL).
   */
  @Field(() => ClearableField, {
    description: 'CLEAR_CONTENT only: the profile field that was blanked (BIO, JOB_TITLE, COMPANY, SCHOOL).',
    nullable: true,
  })
  field!: string | null;

  /**
   * Reason key (MOD-16), e.g. `harassment`, `underage`.
   */
  @Field(() => String, {
    description: 'Reason key (MOD-16), e.g. `harassment`, `underage`.',
    nullable: false,
  })
  reason!: string;

  /**
   * Moderator's note, never shown to the member.
   */
  @Field(() => String, { description: "Moderator's note, never shown to the member.", nullable: false })
  note!: string;

  /**
   * SUSPEND only.
   */
  @Field(() => Date, { description: 'SUSPEND only.', nullable: true })
  expiresAt!: Date | null;

  @Field(() => String, { nullable: true })
  actorId!: string | null;

  @Field(() => String, { nullable: true })
  reportId!: string | null;

  @Field(() => Date, { nullable: true })
  acknowledgedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => [BanEntry], { nullable: true })
  banEntries?: Array<BanEntry>;

  @Field(() => BanAppeal, { nullable: true })
  appeal?: BanAppeal | null;

  @Field(() => ModerationActionCount, { nullable: false })
  _count?: ModerationActionCount;
}
