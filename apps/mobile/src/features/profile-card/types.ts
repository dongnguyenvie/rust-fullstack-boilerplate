import type { DeckCardFieldsFragment } from '@/graphql/graphql';

/**
 * What a card and the full profile show: the public view another member gets
 * (PRO-38b `profile(userId)`, the deck card DIS-13). Discover passes API rows; the
 * profile preview passes `myCardPreview` (PRO-40). Nullable fields are optional so
 * generated GraphQL rows fit as they are.
 */
type DeckCardFields = Omit<DeckCardFieldsFragment, '__typename'>;

export type CardProfile = Pick<DeckCardFields, 'photos' | 'interests'> &
  Partial<Omit<DeckCardFields, 'photos' | 'interests' | 'userId' | 'superLikedYou'>>;

export type CardSpotify = NonNullable<CardProfile['spotify']>;
export type CardSpotifyArtist = CardSpotify['topArtists'][number];
export type CardSpotifyTrack = NonNullable<CardSpotify['anthem']>;
