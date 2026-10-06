import { Field, ID, ObjectType } from '@nestjs/graphql';
import { AuthProvider, Gender, Locale, MemberStatus, OnboardingStep } from '@repo/core';
import { DataExportStatus } from '../users.constants';
import { CalendarDateScalar } from '@modules/@shared/scalars/time.scalars';

@ObjectType()
export class OnboardingStatus {
  @Field() completed: boolean;
  /** First step that is not complete (PRO-2); `DONE` once every step is. */
  @Field(() => OnboardingStep) nextStep: OnboardingStep;
}

/** The signed-in member's own account. Coordinates are the member's own and never shown to others (PRO-11). */
@ObjectType()
export class Me {
  @Field(() => ID) id: string;
  /** Null for a member who signed up with a phone number only (ACC-152). */
  @Field(() => String, { nullable: true }) email: string | null;
  @Field(() => String, { nullable: true }) phone: string | null;
  @Field(() => MemberStatus) status: MemberStatus;
  @Field(() => String, { nullable: true }) firstName: string | null;
  @Field(() => CalendarDateScalar, { nullable: true }) birthday: string | null;
  @Field(() => Date, { nullable: true }) birthdayConfirmedAt: Date | null;
  @Field(() => Gender, { nullable: true }) gender: Gender | null;
  @Field(() => [Gender]) interestedIn: Gender[];
  @Field(() => Number, { nullable: true }) lat: number | null;
  @Field(() => Number, { nullable: true }) lng: number | null;
  @Field(() => Date, { nullable: true }) locationUpdatedAt: Date | null;
  @Field() timeZone: string;
  @Field(() => Locale) locale: Locale;
  @Field(() => Date, { nullable: true }) onboardingCompletedAt: Date | null;
  @Field(() => OnboardingStatus) onboarding: OnboardingStatus;
}

@ObjectType()
export class MemberIdentity {
  @Field(() => ID) id: string;
  @Field(() => AuthProvider) provider: AuthProvider;
  @Field(() => String, { nullable: true }) email: string | null;
  /** E.164, PHONE identity only. */
  @Field(() => String, { nullable: true }) phone: string | null;
  @Field(() => Date) createdAt: Date;
}

@ObjectType()
export class ContactChangeRequest {
  @Field(() => Date) resendAvailableAt: Date;
  @Field(() => Date) expiresAt: Date;
}

@ObjectType()
export class AccountDeletion {
  @Field(() => Date) deletedAt: Date;
  /** When the purge removes the data for good (ACC-61). */
  @Field(() => Date) purgeAt: Date;
}

/** ACC-140..145: the member's personal data export. The file key is never exposed. */
@ObjectType()
export class DataExport {
  @Field(() => ID) id: string;
  @Field(() => DataExportStatus) status: DataExportStatus;
  @Field(() => Date) requestedAt: Date;
  @Field(() => Date, { nullable: true }) readyAt: Date | null;
  @Field(() => Date, { nullable: true }) expiresAt: Date | null;
}
