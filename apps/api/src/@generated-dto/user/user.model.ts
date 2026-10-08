import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { MemberStatus } from '@repo/core';
import { Gender } from '@repo/core';
import { Float } from '@nestjs/graphql';
import { HideField } from '@nestjs/graphql';
import { Locale } from '@repo/core';
import { Identity } from '../identity/identity.model';
import { Session } from '../session/session.model';
import { Consent } from '../consent/consent.model';
import { UserCount } from './user-count.output';

@ObjectType()
export class User {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  email!: string;

  @Field(() => String, { nullable: true })
  phone!: string | null;

  /**
   * Display name from the social provider at sign-up (Google / Apple), before onboarding sets `firstName`.
   */
  @Field(() => String, {
    description:
      'Display name from the social provider at sign-up (Google / Apple), before onboarding sets `firstName`.',
    nullable: true,
  })
  name!: string | null;

  @Field(() => Boolean, { defaultValue: true, nullable: false })
  isActive!: boolean;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => Date, { nullable: true })
  deletedAt!: Date | null;

  @Field(() => MemberStatus, { defaultValue: 'ONBOARDING', nullable: false })
  status!: string;

  @Field(() => Date, { nullable: true })
  suspendedUntil!: Date | null;

  @Field(() => String, { nullable: true })
  firstName!: string | null;

  /**
   * Calendar date, stored at 00:00 UTC (P1.1).
   */
  @Field(() => Date, { description: 'Calendar date, stored at 00:00 UTC (P1.1).', nullable: true })
  birthday!: Date | null;

  /**
   * Set once by confirmBirthday; after that the birthday is immutable (P1.3).
   */
  @Field(() => Date, {
    description: 'Set once by confirmBirthday; after that the birthday is immutable (P1.3).',
    nullable: true,
  })
  birthdayConfirmedAt!: Date | null;

  @Field(() => Gender, { nullable: true })
  gender!: string | null;

  @Field(() => [Gender], { nullable: true })
  interestedIn!: Array<string>;

  /**
   * Exact coordinates are never exposed to other members (PRO-11).
   */
  @HideField()
  lat!: number | null;

  @HideField()
  lng!: number | null;

  @Field(() => Date, { nullable: true })
  locationUpdatedAt!: Date | null;

  /**
   * DIS-80: last member request, written at most once per 5 min. Never shown to
   * other members; they only get `recentlyActive` (DIS-81).
   */
  @HideField()
  lastActiveAt!: Date | null;

  /**
   * IANA zone from the device (PRO-12).
   */
  @Field(() => String, {
    defaultValue: 'UTC',
    description: 'IANA zone from the device (PRO-12).',
    nullable: false,
  })
  timeZone!: string;

  /**
   * SUMMARY decision 4.
   */
  @Field(() => Locale, { defaultValue: 'en', description: 'SUMMARY decision 4.', nullable: false })
  locale!: string;

  @Field(() => Date, { nullable: true })
  onboardingCompletedAt!: Date | null;

  /**
   * deletedAt + 30 days (ACC-61); the purge job runs then.
   */
  @Field(() => Date, {
    description: 'deletedAt + 30 days (ACC-61); the purge job runs then.',
    nullable: true,
  })
  purgeAfter!: Date | null;

  @Field(() => Date, { nullable: true })
  purgedAt!: Date | null;

  /**
   * Optional free text from the delete-account screen.
   */
  @Field(() => String, { description: 'Optional free text from the delete-account screen.', nullable: true })
  deletionReason!: string | null;

  /**
   * Status at deletion time, so a restore keeps a suspension or ban in force.
   */
  @Field(() => String, {
    description: 'Status at deletion time, so a restore keeps a suspension or ban in force.',
    nullable: true,
  })
  statusBeforeDeletion!: string | null;

  /**
   * Seeded demo member (`pnpm --filter api seed:demo`); never created by real sign-up.
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'Seeded demo member (`pnpm --filter api seed:demo`); never created by real sign-up.',
    nullable: false,
  })
  isDemo!: boolean;

  @Field(() => [Identity], { nullable: true })
  identities?: Array<Identity>;

  @Field(() => [Session], { nullable: true })
  sessions?: Array<Session>;

  @Field(() => [Consent], { nullable: true })
  consents?: Array<Consent>;

  @Field(() => UserCount, { nullable: false })
  _count?: UserCount;
}
