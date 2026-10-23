/**
 * Public API of the `calls` feature (R4, ENG-458): code outside `features/calls/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { formatCallDuration } from './calls-types';
export { default as CallsListener } from './components/listener.vue';
export { useCalls } from './composables/use-calls';
