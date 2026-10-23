/**
 * Public API of the `profile-card` feature (R4, ENG-458): code outside `features/profile-card/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { default as ProfileCardFullProfile } from './components/full-profile.vue';
export { default as ProfileCard } from './components/profile-card.vue';
export { default as ProfileCardSpotifyArtists } from './components/spotify-artists.vue';
export { default as ProfileCardSpotifyTrack } from './components/spotify-track.vue';
export type { ProfileCardData } from './profile-card-types';
