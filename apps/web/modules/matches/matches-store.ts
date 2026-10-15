import { defineStore } from 'pinia';
import type { ItsAMatch } from './matches-types';

/** State behind `useItsAMatch` (MAT-10, MAT-11, MAT-29). */
export const useMatchesStore = defineStore('matches', {
  state: () => ({
    itsAMatchQueue: [] as ItsAMatch[],
    /** Matches already shown in this tab, so the swipe result and the realtime event never both open it. */
    shownMatchIds: [] as string[],
    /** Ticks on every match change so the match and likes lists refetch. */
    version: 0,
  }),
});
