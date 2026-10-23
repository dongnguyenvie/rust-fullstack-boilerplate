/**
 * Public API of the `admin-promo-codes` feature (R4, ENG-458): code outside `features/admin-promo-codes/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { useAdminPromoCodes } from './composables/use-admin-promo-codes';
export { PROMO_PLANS, emptyPromoCodeForm } from './promo-code-form';
export type { PromoCodeForm } from './promo-code-form';
