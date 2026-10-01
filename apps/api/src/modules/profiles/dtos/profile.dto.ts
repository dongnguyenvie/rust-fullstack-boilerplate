import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { Smoking, Drinking, Workout, Pets, Diet, Zodiac, Religion, Gender, LookingFor } from '@repo/core';
import { PhotoOutput } from '@modules/photos/dtos/photo.dto';
import { ProfileVideoOutput } from '@modules/photos/dtos/profile-video.dto';
import { Place } from '@modules/users/passport';
import { PublicSpotify } from '../spotify/dtos/spotify.dto';

/** PRO-141: one answered prompt; the question text comes from `PROFILE_PROMPTS` in `@repo/core`. */
@ObjectType()
export class ProfilePromptAnswer {
  @Field() key: string;
  @Field() answer: string;
}

/** The signed-in member's own profile fields (PRO-30..37) and pause state (PRO-60). */
@ObjectType()
export class MyProfile {
  @Field(() => String, { nullable: true }) bio: string | null;
  @Field(() => String, { nullable: true }) jobTitle: string | null;
  @Field(() => String, { nullable: true }) company: string | null;
  @Field(() => String, { nullable: true }) school: string | null;
  @Field(() => Int, { nullable: true }) heightCm: number | null;
  @Field(() => LookingFor, { nullable: true }) lookingFor: LookingFor | null;
  /** Keys from the interest catalog in `@repo/core`; labels come from the client locale files. */
  @Field(() => [String]) interests: string[];
  /** PRO-80 lifestyle; null = prefer not to say. */
  @Field(() => Smoking, { nullable: true }) smoking: Smoking | null;
  @Field(() => Drinking, { nullable: true }) drinking: Drinking | null;
  @Field(() => Workout, { nullable: true }) workout: Workout | null;
  @Field(() => Pets, { nullable: true }) pets: Pets | null;
  @Field(() => Diet, { nullable: true }) diet: Diet | null;
  @Field(() => Zodiac, { nullable: true }) zodiac: Zodiac | null;
  @Field(() => Religion, { nullable: true }) religion: Religion | null;
  /** PRO-142: in display order. */
  @Field(() => [ProfilePromptAnswer]) prompts: ProfilePromptAnswer[];
  @Field() showGender: boolean;
  /** DIS-82: show (and see) the recently-active dot. */
  @Field() showRecentlyActive: boolean;
  /** DIS-85: stored flags; they apply only while `canHideAgeDistance` (DIS-87). */
  @Field() hideAge: boolean;
  @Field() hideDistance: boolean;
  /** DIS-85: the member holds `HIDE_AGE_DISTANCE` now. */
  @Field() canHideAgeDistance: boolean;
  /** DIS-90: stored flag; it applies only while `canGoIncognito` (DIS-93). */
  @Field() incognito: boolean;
  /** DIS-90: the member holds `INCOGNITO` now. */
  @Field() canGoIncognito: boolean;
  @Field() paused: boolean;
  @Field(() => Date, { nullable: true }) pausedAt: Date | null;
}

/**
 * What another member may see (P3, PRO-11, PRO-25). Never birthday, coordinates,
 * email or account status.
 */
@ObjectType()
export class PublicProfile {
  @Field(() => ID) userId: string;
  @Field(() => String, { nullable: true }) firstName: string | null;
  /** Null when the member hides it (DIS-86). */
  @Field(() => Int, { nullable: true }) age: number | null;
  /** Whole km from the viewer, rounded up, minimum 1; null when either side has no location, it is hidden (DIS-86) or the member is passporting (DIS-114). */
  @Field(() => Int, { nullable: true }) distanceKm: number | null;
  /** DIS-114: the city the member is swiping from with Passport, shown instead of a distance. */
  @Field(() => Place, { nullable: true }) passportPlace: Place | null;
  /** Approved photos only, in position order. */
  @Field(() => [PhotoOutput]) photos: PhotoOutput[];
  @Field(() => String, { nullable: true }) bio: string | null;
  @Field(() => [String]) interests: string[];
  @Field(() => String, { nullable: true }) jobTitle: string | null;
  @Field(() => String, { nullable: true }) company: string | null;
  @Field(() => String, { nullable: true }) school: string | null;
  @Field(() => Int, { nullable: true }) heightCm: number | null;
  @Field(() => LookingFor, { nullable: true }) lookingFor: LookingFor | null;
  @Field(() => Smoking, { nullable: true }) smoking: Smoking | null;
  @Field(() => Drinking, { nullable: true }) drinking: Drinking | null;
  @Field(() => Workout, { nullable: true }) workout: Workout | null;
  @Field(() => Pets, { nullable: true }) pets: Pets | null;
  @Field(() => Diet, { nullable: true }) diet: Diet | null;
  @Field(() => Zodiac, { nullable: true }) zodiac: Zodiac | null;
  @Field(() => Religion, { nullable: true }) religion: Religion | null;
  /** PRO-142, PRO-143: in display order, shown between photos. */
  @Field(() => [ProfilePromptAnswer]) prompts: ProfilePromptAnswer[];
  /** PRO-153: the approved video only, else null. */
  @Field(() => ProfileVideoOutput, { nullable: true }) video: ProfileVideoOutput | null;
  /** PRO-165: top artists and anthem when Spotify is connected. */
  @Field(() => PublicSpotify, { nullable: true }) spotify: PublicSpotify | null;
  /** Only when the member chose to show it (PRO-5). */
  @Field(() => Gender, { nullable: true }) gender: Gender | null;
  /** DIS-81: active within the last 24 h and both sides show activity; never the timestamp. */
  @Field() recentlyActive: boolean;
  /** PRO-130..132: the blue Verified badge is valid right now. */
  @Field() verified: boolean;
}

/** PRO-50..53. `showGenders` is the member's `interestedIn` (PRO-52). */
@ObjectType()
export class DiscoverySettingsOutput {
  @Field(() => Int) maxDistanceKm: number;
  @Field(() => Int) ageMin: number;
  /** 80 means "80 and over". */
  @Field(() => Int) ageMax: number;
  @Field(() => [Gender]) showGenders: Gender[];
  @Field() widenWhenEmpty: boolean;
}
