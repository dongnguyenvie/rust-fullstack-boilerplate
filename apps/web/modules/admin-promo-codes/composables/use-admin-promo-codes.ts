import {
  AdminPromoCodesDocument,
  AdminCreatePromoCodeDocument,
  AdminSetPromoCodeActiveDocument,
  SubscriptionTier,
  type AdminPromoCodeFieldsFragment,
} from '~/graphql';
import { adminRequest } from '~/modules/admin/admin-client';
import type { ApiFailure } from '~/modules/graphql/graphql-errors';

export type AdminPromoCodeRow = AdminPromoCodeFieldsFragment;

/** SUB-28: the plans a code can grant. */
export const PROMO_PLANS = [SubscriptionTier.PLUS, SubscriptionTier.GOLD, SubscriptionTier.PLATINUM] as const;

export interface PromoCodeForm {
  code: string;
  plan: SubscriptionTier;
  durationDays: number;
  maxRedemptions: string;
  /** `YYYY-MM-DD`, the last day the code can be redeemed. */
  expiresOn: string;
  note: string;
}

export function emptyPromoCodeForm(): PromoCodeForm {
  return { code: '', plan: SubscriptionTier.PLUS, durationDays: 30, maxRedemptions: '', expiresOn: '', note: '' };
}

/** SUB-28: codes newest first, create, and the active switch. */
export function useAdminPromoCodes() {
  const rows = ref<AdminPromoCodeRow[]>([]);
  const loading = ref(false);
  const saving = ref(false);
  const pending = ref<string | null>(null);
  const failure = ref<ApiFailure | null>(null);

  async function reload() {
    loading.value = true;
    const result = await adminRequest(AdminPromoCodesDocument);
    loading.value = false;
    failure.value = result.failure;
    rows.value = result.data?.adminPromoCodes.promoCodes ?? [];
  }

  async function create(form: PromoCodeForm): Promise<ApiFailure | null> {
    saving.value = true;
    const max = Number.parseInt(form.maxRedemptions, 10);
    const result = await adminRequest(AdminCreatePromoCodeDocument, {
      input: {
        code: form.code.trim().toUpperCase(),
        plan: form.plan,
        durationDays: form.durationDays,
        maxRedemptions: Number.isFinite(max) && max > 0 ? max : null,
        // End of the chosen day in the admin's local time.
        expiresAt: form.expiresOn ? new Date(`${form.expiresOn}T23:59:59`).toISOString() : null,
        note: form.note.trim() || null,
      },
    });
    saving.value = false;
    failure.value = result.failure;
    if (result.failure) return result.failure;
    rows.value = [result.data.adminCreatePromoCode.promoCode, ...rows.value];
    return null;
  }

  async function setActive(row: AdminPromoCodeRow, active: boolean) {
    pending.value = row.id;
    const result = await adminRequest(AdminSetPromoCodeActiveDocument, { input: { id: row.id, active } });
    pending.value = null;
    failure.value = result.failure;
    if (result.data) rows.value = rows.value.map((r) => (r.id === row.id ? result.data.adminSetPromoCodeActive.promoCode : r));
  }

  return { rows, loading, saving, pending, failure, reload, create, setActive };
}
