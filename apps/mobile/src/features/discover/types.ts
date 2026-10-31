import type {
  BoostRun,
  BoostStatus as ApiBoostStatus,
  DeckCard as ApiDeckCard,
  PassportStatus as ApiPassportStatus,
  Photo,
  Place,
  SwipeLimits,
} from '@/core/api';

/** A deck card with its photo and interest lists never null. */
export type DeckCard = Omit<ApiDeckCard, 'photos' | 'interests'> & { photos: Photo[]; interests: string[] };
/** The API sends `null` for no running Boost and no summary to show. */
export type BoostStatus = Omit<ApiBoostStatus, 'active' | 'summary'> & {
  active: BoostRun | null;
  summary: BoostRun | null;
};
/** The API sends `null` for the real location. */
export type PassportStatus = Omit<ApiPassportStatus, 'active'> & { active: Place | null };
export type { Place, SwipeLimits };
