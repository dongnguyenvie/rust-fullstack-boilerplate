/**
 * Public API of the `matches` feature (R4, ENG-458): code outside `features/matches/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { default as MatchesLikesYouGrid } from './components/likes-you-grid.vue';
export { default as MatchesListener } from './components/listener.vue';
export { default as MatchesNewMatchesRow } from './components/new-matches-row.vue';
export { default as MatchesSidebar } from './components/sidebar.vue';
export { default as MatchesUnmatchDialog } from './components/unmatch-dialog.vue';
export { useItsAMatch } from './composables/use-its-a-match';
export { useLikesYou } from './composables/use-likes-you';
export { useMarkMatchSeen } from './composables/use-mark-match-seen';
export { useMatch } from './composables/use-match';
export { useMatches } from './composables/use-matches';
export { mainPhoto, matchExpiry, timeLeftParts, toCard } from './matches-types';
