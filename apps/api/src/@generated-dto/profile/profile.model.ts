import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';
import { LookingFor } from '@repo/core';
import { Smoking } from '@repo/core';
import { Drinking } from '@repo/core';
import { Workout } from '@repo/core';
import { Pets } from '@repo/core';
import { Diet } from '@repo/core';
import { Zodiac } from '@repo/core';
import { Religion } from '@repo/core';

@ObjectType()
export class Profile {
  @Field(() => ID, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: true })
  bio!: string | null;

  @Field(() => String, { nullable: true })
  jobTitle!: string | null;

  @Field(() => String, { nullable: true })
  company!: string | null;

  @Field(() => String, { nullable: true })
  school!: string | null;

  @Field(() => Int, { nullable: true })
  heightCm!: number | null;

  @Field(() => LookingFor, { nullable: true })
  lookingFor!: string | null;

  /**
   * 0–5 keys from INTERESTS in @repo/core
   */
  @Field(() => [String], { description: '0–5 keys from INTERESTS in @repo/core', nullable: true })
  interests!: Array<string>;

  /**
   * PRO-80 lifestyle fields: enum keys from @repo/core, null = prefer not to say
   */
  @Field(() => Smoking, {
    description: 'PRO-80 lifestyle fields: enum keys from @repo/core, null = prefer not to say',
    nullable: true,
  })
  smoking!: string | null;

  @Field(() => Drinking, { nullable: true })
  drinking!: string | null;

  @Field(() => Workout, { nullable: true })
  workout!: string | null;

  @Field(() => Pets, { nullable: true })
  pets!: string | null;

  @Field(() => Diet, { nullable: true })
  diet!: string | null;

  @Field(() => Zodiac, { nullable: true })
  zodiac!: string | null;

  @Field(() => Religion, { nullable: true })
  religion!: string | null;

  /**
   * PRO-5: print the member's gender on their card
   */
  @Field(() => Boolean, {
    defaultValue: true,
    description: "PRO-5: print the member's gender on their card",
    nullable: false,
  })
  showGender!: boolean;

  /**
   * DIS-82: show (and see) the recently-active dot
   */
  @Field(() => Boolean, {
    defaultValue: true,
    description: 'DIS-82: show (and see) the recently-active dot',
    nullable: false,
  })
  showRecentlyActive!: boolean;

  /**
   * DIS-85: paid; applies only while the member holds HIDE_AGE_DISTANCE (DIS-87)
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'DIS-85: paid; applies only while the member holds HIDE_AGE_DISTANCE (DIS-87)',
    nullable: false,
  })
  hideAge!: boolean;

  @Field(() => Boolean, { defaultValue: false, nullable: false })
  hideDistance!: boolean;

  /**
   * DIS-90: paid; applies only while the member holds INCOGNITO (DIS-93)
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'DIS-90: paid; applies only while the member holds INCOGNITO (DIS-93)',
    nullable: false,
  })
  incognito!: boolean;

  @Field(() => Date, { nullable: true })
  pausedAt!: Date | null;

  /**
   * PRO-130: when selfie verification was approved; the badge is valid only while the main photo is in `verifiedPhotoIds` (PRO-131).
   */
  @Field(() => Date, {
    description:
      'PRO-130: when selfie verification was approved; the badge is valid only while the main photo is in `verifiedPhotoIds` (PRO-131).',
    nullable: true,
  })
  verifiedAt!: Date | null;

  @Field(() => [String], { nullable: true })
  verifiedPhotoIds!: Array<string>;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
