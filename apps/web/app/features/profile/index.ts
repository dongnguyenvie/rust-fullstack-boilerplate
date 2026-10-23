/**
 * Public API of the `profile` feature (R4, ENG-458): code outside `features/profile/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { default as ProfileDiscoverySettingsForm } from './components/discovery-settings-form.vue';
export { default as ProfilePauseSwitch } from './components/pause-switch.vue';
export { default as ProfileDetailsForm } from './components/profile-details-form.vue';
export { default as ProfileSpotifyCard } from './components/spotify-card.vue';
export { default as ProfileVerificationStatus } from './components/verification-status.vue';
export { default as ProfileVideoCard } from './components/video-card.vue';
export { useDiscoverySettings } from './composables/use-discovery-settings';
export { useMyCardPreview } from './composables/use-my-card-preview';
export { useProfileEditor } from './composables/use-profile-editor';
export { useProfilePause } from './composables/use-profile-pause';
