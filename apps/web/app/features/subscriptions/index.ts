/**
 * Public API of the `subscriptions` feature (R4, ENG-458): code outside `features/subscriptions/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { default as SubscriptionsInvitePanel } from './components/invite-panel.vue';
export { default as SubscriptionsSubscriptionCard } from './components/subscription-card.vue';
export { default as SubscriptionsUpsellDialog } from './components/upsell-dialog.vue';
export type { UpsellEntry } from './subscriptions-types';
