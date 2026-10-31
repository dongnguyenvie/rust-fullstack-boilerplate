import type { DeckCard, SpotifyArtist, SpotifyTrack } from '@/core/api';

/**
 * What a card and the full profile show: the public view another member gets
 * (PRO-38b `profile(userId)`, the deck card DIS-13). Discover passes API rows; the
 * profile preview passes `myCardPreview` (PRO-40). Nullable fields are optional so
 * API rows fit as they are.
 */
type DeckCardFields = Omit<DeckCard, 'userId' | 'superLikedYou'>;

export type CardProfile = Pick<DeckCardFields, 'photos' | 'interests'> &
  Partial<Omit<DeckCardFields, 'photos' | 'interests'>>;

export type CardSpotifyArtist = SpotifyArtist;
export type CardSpotifyTrack = SpotifyTrack;
