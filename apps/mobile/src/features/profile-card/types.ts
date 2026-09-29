import type { Diet, Drinking, Gender, LookingFor, Pets, Religion, Smoking, Workout, Zodiac } from '@/graphql/graphql';

/**
 * What a card and the full profile show: the public view another member gets
 * (PRO-38b `profile(userId)`, the deck card DIS-13). Discover passes API rows; the
 * profile preview passes `myCardPreview` (PRO-40). Nullable fields are optional so
 * generated GraphQL rows fit as they are.
 */
export type CardProfile = {
  firstName?: string | null;
  age?: number | null;
  /** Whole km, rounded up, at least 1 (PRO-11); null when either side has no location. */
  distanceKm?: number | null;
  /** DIS-114: the member swipes from this city with Passport; shown instead of a distance. */
  passportPlace?: { name: string; countryName: string } | null;
  /** Only when the member shows it (PRO-5). */
  gender?: Gender | null;
  /** Approved photos in position order (PRO-25). */
  photos: { id: string; url: string }[];
  bio?: string | null;
  interests: string[];
  jobTitle?: string | null;
  company?: string | null;
  school?: string | null;
  heightCm?: number | null;
  lookingFor?: LookingFor | null;
  /** Lifestyle (PRO-80); null = prefer not to say, not shown. */
  smoking?: Smoking | null;
  drinking?: Drinking | null;
  workout?: Workout | null;
  pets?: Pets | null;
  diet?: Diet | null;
  zodiac?: Zodiac | null;
  religion?: Religion | null;
  /** DIS-81: active within 24 h; never a time. */
  recentlyActive?: boolean | null;
  /** PRO-132: the blue Verified badge. */
  verified?: boolean | null;
};
