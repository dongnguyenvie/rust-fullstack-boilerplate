import {
  adminCreatePromoCode,
  adminPromoCodes,
  adminSetPromoCodeActive,
} from '~/core/api/__generated__/admin/admin-subscriptions/admin-subscriptions';
import type { AdminCreatePromoCodeInputPlan, PromoCode } from '~/core/api/__generated__/admin/models';
import { adminCall } from '~/features/admin';
import type { ApiFailure } from '~/core/api/api-errors';
import type { PromoCodeForm } from '../promo-code-form';
import { ref } from 'vue';

export type AdminPromoCodeRow = PromoCode;

/** SUB-28: codes newest first, create, and the active switch. */
export function useAdminPromoCodes() {
  const rows = ref<AdminPromoCodeRow[]>([]);
  const loading = ref(false);
  const saving = ref(false);
  const pending = ref<string | null>(null);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    loading.value = true;
    const result = await adminCall(() => adminPromoCodes());
    loading.value = false;
    failure.value = result.failure;
    rows.value = result.data?.promoCodes ?? [];
  }

  async function create(form: PromoCodeForm): Promise<ApiFailure | null> {
    saving.value = true;
    const max = Number.parseInt(form.maxRedemptions, 10);
    const result = await adminCall(() =>
      adminCreatePromoCode({
        code: form.code.trim().toUpperCase(),
        plan: form.plan as AdminCreatePromoCodeInputPlan,
        durationDays: form.durationDays,
        maxRedemptions: Number.isFinite(max) && max > 0 ? max : undefined,
        // End of the chosen day in the admin's local time.
        expiresAt: form.expiresOn ? new Date(`${form.expiresOn}T23:59:59`).toISOString() : undefined,
        note: form.note.trim() || undefined,
      }),
    );
    saving.value = false;
    failure.value = result.failure;
    if (result.failure) return result.failure;
    rows.value = [result.data.promoCode, ...rows.value];
    return null;
  }

  async function setActive(row: AdminPromoCodeRow, active: boolean) {
    pending.value = row.id;
    const result = await adminCall(() => adminSetPromoCodeActive(row.id, { active }));
    pending.value = null;
    failure.value = result.failure;
    if (result.data) {
      const updated = result.data.promoCode;
      rows.value = rows.value.map((r) => (r.id === row.id ? updated : r));
    }
  }

  return { rows, loading, saving, pending, failure, refresh, create, setActive };
}
