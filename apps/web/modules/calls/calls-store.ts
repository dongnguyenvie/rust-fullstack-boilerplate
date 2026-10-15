import { defineStore } from 'pinia';
import type { CallItem, CallSession } from './calls-types';

/** State behind `useCalls` (CHA-109..120): the call on screen and the call ringing for me. */
export const useCallsStore = defineStore('calls', {
  state: () => ({
    session: null as CallSession | null,
    incoming: null as CallItem | null,
    /** The pending "close the call screen" after a notice (CHA-119); one at a time, client only. */
    closeTimer: null as ReturnType<typeof setTimeout> | null,
  }),
});
