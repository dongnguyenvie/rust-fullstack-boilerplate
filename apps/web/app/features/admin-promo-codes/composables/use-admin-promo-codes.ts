import {
  AdminPromoCodesDocument,
  AdminCreatePromoCodeDocument,
  AdminSetPromoCodeActiveDocument,
  type AdminPromoCodeFieldsFragment,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import type { PromoCodeForm } from '../promo-code-form';
import { ref } from 'vue';

export type AdminPromoCodeRow = AdminPromoCodeFieldsFragment;

/** SUB-28: codes newest first, create, and the active switch. */
export function useAdminPromoCodes() {
  const rows = ref<AdminPromoCodeRow[]>([]);
  const loading = ref(false);
  const saving = ref(false);
  const pending = ref<string | null>(null);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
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
    if (result.data)
      rows.value = rows.value.map((r) =>
        r.id === row.id ? result.data.adminSetPromoCodeActive.promoCode : r,
      );
  }

  return { rows, loading, saving, pending, failure, refresh, create, setActive };
}
