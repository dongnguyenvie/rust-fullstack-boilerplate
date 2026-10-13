import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { ReportReason, ReportStatus } from '@modules/safety/safety.constants';
import { AppealStatus, ModerationActionType } from '../moderation.constants';

// ---- member side ------------------------------------------------------------

@ObjectType()
export class BanAppeal {
  @Field(() => ID) id: string;
  @Field(() => AppealStatus) status: AppealStatus;
  /** `BAN` or `SUSPEND`. */
  @Field(() => ModerationActionType) sanctionType: ModerationActionType;
  @Field(() => Date) createdAt: Date;
}

// ---- admin queue ------------------------------------------------------------

/** MOD-84: the sanction the member appeals. */
@ObjectType()
export class AppealedAction {
  @Field(() => ID) id: string;
  @Field(() => ModerationActionType) type: ModerationActionType;
  @Field(() => String) reason: string;
  /** The moderator's note (MOD-16), for the reviewer only. */
  @Field(() => String) note: string;
  @Field(() => Date, { nullable: true }) expiresAt: Date | null;
  @Field(() => ID, { nullable: true }) actorId: string | null;
  @Field(() => String, { nullable: true }) actorName: string | null;
  @Field(() => ID, { nullable: true }) reportId: string | null;
  /** Ban-list rows this action wrote that are still listed. */
  @Field(() => Int) banEntries: number;
  @Field(() => Date) createdAt: Date;
}

/** MOD-84: a report against the member; the evidence is on the report case. */
@ObjectType()
export class AppealReport {
  @Field(() => ID) id: string;
  @Field(() => [ReportReason]) reasons: ReportReason[];
  @Field(() => String, { nullable: true }) details: string | null;
  @Field(() => ReportStatus) status: ReportStatus;
  @Field(() => String, { nullable: true }) resolution: string | null;
  @Field(() => Int) evidenceCount: number;
  @Field(() => Date) createdAt: Date;
}

@ObjectType()
export class AppealQueueItem {
  @Field(() => ID) id: string;
  @Field(() => AppealStatus) status: AppealStatus;
  @Field(() => String) message: string;
  @Field(() => String) locale: string;
  @Field(() => ID) userId: string;
  @Field(() => String, { nullable: true }) userName: string | null;
  /** Member status now (MemberStatus). */
  @Field(() => String, { nullable: true }) userStatus: string | null;
  @Field(() => AppealedAction) action: AppealedAction;
  @Field(() => [AppealReport]) reports: AppealReport[];
  @Field(() => String, { nullable: true }) note: string | null;
  @Field(() => ID, { nullable: true }) decidedBy: string | null;
  @Field(() => Date, { nullable: true }) decidedAt: Date | null;
  @Field(() => Date) createdAt: Date;
}
