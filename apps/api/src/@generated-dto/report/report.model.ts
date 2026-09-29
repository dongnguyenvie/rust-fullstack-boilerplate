import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ReportEvidence } from '../report-evidence/report-evidence.model';
import { ReportCount } from './report-count.output';

@ObjectType()
export class Report {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  reporterId!: string;

  @Field(() => String, { nullable: false })
  reportedId!: string;

  /**
   * FAKE_PROFILE | INAPPROPRIATE_PHOTOS | INAPPROPRIATE_MESSAGES | HARASSMENT | SPAM_SCAM | UNDERAGE | OFFLINE_BEHAVIOR | OTHER
   */
  @Field(() => [String], {
    description:
      'FAKE_PROFILE | INAPPROPRIATE_PHOTOS | INAPPROPRIATE_MESSAGES | HARASSMENT | SPAM_SCAM | UNDERAGE | OFFLINE_BEHAVIOR | OTHER',
    nullable: true,
  })
  reasons!: Array<string>;

  /**
   * Optional note, ≤ 500; required for OTHER.
   */
  @Field(() => String, { description: 'Optional note, ≤ 500; required for OTHER.', nullable: true })
  details!: string | null;

  /**
   * PROFILE | CHAT | MATCH | PAST_CONTACT
   */
  @Field(() => String, { description: 'PROFILE | CHAT | MATCH | PAST_CONTACT', nullable: false })
  context!: string;

  @Field(() => String, { nullable: true })
  conversationId!: string | null;

  /**
   * OPEN | IN_REVIEW | ACTIONED | DISMISSED
   */
  @Field(() => String, {
    defaultValue: 'OPEN',
    description: 'OPEN | IN_REVIEW | ACTIONED | DISMISSED',
    nullable: false,
  })
  status!: string;

  /**
   * NORMAL | URGENT
   */
  @Field(() => String, { defaultValue: 'NORMAL', description: 'NORMAL | URGENT', nullable: false })
  priority!: string;

  /**
   * SAF-17: stored but sorted lower and not counted toward auto-hide.
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'SAF-17: stored but sorted lower and not counted toward auto-hide.',
    nullable: false,
  })
  lowTrust!: boolean;

  /**
   * NOT_A_VIOLATION | NO_ACTION | WARN | SUSPEND | BAN | RESTORE, set by moderation.
   */
  @Field(() => String, {
    description: 'NOT_A_VIOLATION | NO_ACTION | WARN | SUSPEND | BAN | RESTORE, set by moderation.',
    nullable: true,
  })
  resolution!: string | null;

  @Field(() => String, { nullable: true })
  resolvedBy!: string | null;

  @Field(() => Date, { nullable: true })
  resolvedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => [ReportEvidence], { nullable: true })
  evidence?: Array<ReportEvidence>;

  @Field(() => ReportCount, { nullable: false })
  _count?: ReportCount;
}
