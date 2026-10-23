/**
 * Public API of the `discover` feature (R4, ENG-458): code outside `features/discover/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { default as DiscoverBoostStatus } from './components/boost-status.vue';
export { default as DiscoverDeck } from './components/deck.vue';
export { default as DiscoverExploreThemes } from './components/explore-themes.vue';
export { default as DiscoverPassportPicker } from './components/passport-picker.vue';
export { default as DiscoverProfileSheet } from './components/profile-sheet.vue';
export { default as DiscoverSectionTabs } from './components/section-tabs.vue';
export { default as DiscoverTopPicksGrid } from './components/top-picks-grid.vue';
export type { DeckMatch } from './composables/use-deck';
export { useSwipe } from './composables/use-swipe';
export { EXPLORE_THEME_ICONS } from './explore-themes';
