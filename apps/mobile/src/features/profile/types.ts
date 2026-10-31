import type { MyProfile, MySpotify } from '@/core/api';

/** The member's own profile fields with the list fields never null. */
export type ProfileFields = Omit<MyProfile, 'interests' | 'prompts'> & {
  interests: string[];
  prompts: NonNullable<MyProfile['prompts']>;
};

/** The connected Spotify account with the artist list never null. */
export type MySpotifyFields = Omit<MySpotify, 'topArtists'> & {
  topArtists: NonNullable<MySpotify['topArtists']>;
};
