import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ReportReason } from '@modules/safety/safety.constants';
import { ReportContext } from '@modules/safety/safety.constants';
import { ReportStatus } from '@modules/safety/safety.constants';
import { SafetyPriority } from '@modules/safety/safety.constants';
import { ReportResolution } from '@modules/safety/safety.constants';
import { ReportSnapshot } from '../report-snapshot/report-snapshot.model';
import { ReportCount } from './report-count.output';

@ObjectType()
export class Report {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  reporterId!: string;

  @Field(() => String, { nullable: false })
  reportedId!: string;

  @Field(() => [ReportReason], { nullable: true })
  reasons!: Array<string>;

  /**
   * Optional note, ≤ 500; required for OTHER.
   */
  @Field(() => String, { description: 'Optional note, ≤ 500; required for OTHER.', nullable: true })
  details!: string | null;

  @Field(() => ReportContext, { nullable: false })
  context!: string;

  @Field(() => String, { nullable: true })
  conversationId!: string | null;

  @Field(() => ReportStatus, { defaultValue: 'OPEN', nullable: false })
  status!: string;

  @Field(() => SafetyPriority, { defaultValue: 'NORMAL', nullable: false })
  priority!: string;

  /**
   * SAF-17: stored but sorted lower and not counted toward auto-hide.
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'SAF-17: stored but sorted lower and not counted toward auto-hide.',
    nullable: false,
  })
  isLowTrust!: boolean;

  /**
   * Set by moderation.
   */
  @Field(() => ReportResolution, { description: 'Set by moderation.', nullable: true })
  resolution!: string | null;

  @Field(() => String, { nullable: true })
  resolvedById!: string | null;

  @Field(() => Date, { nullable: true })
  resolvedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => [ReportSnapshot], { nullable: true })
  evidence?: Array<ReportSnapshot>;

  @Field(() => ReportCount, { nullable: false })
  _count?: ReportCount;
}
