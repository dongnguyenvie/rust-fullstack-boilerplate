<script setup lang="ts">
import { Plus, Ticket } from 'lucide-vue-next';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { useAdminPromoCodes } from '~/features/admin-promo-codes/composables/use-admin-promo-codes';
import { emptyPromoCodeForm } from '~/features/admin-promo-codes/promo-code-form';
import CreateDialog from './create-dialog.vue';

/** Promo codes (subscriptions.md SUB-28): redeemed / max, expiry and the active switch, plus a create form. */
const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDate } = useAdminFormat();

useHead({ title: () => t('admin.promoCodes.title') });

const { rows, loading, saving, pending, failure, refresh, create, setActive } = useAdminPromoCodes();
const form = ref(emptyPromoCodeForm());
const open = ref(false);

async function submit() {
  if (!(await create(form.value))) {
    form.value = emptyPromoCodeForm();
    open.value = false;
  }
}

onMounted(refresh);
</script>

<template>
  <section class="w-full space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold">{{ $t('admin.promoCodes.title') }}</h1>
      <Button @click="open = true"><Plus class="size-4" />{{ $t('admin.promoCodes.new') }}</Button>
    </div>

    <SharedFormError v-if="failure && rows.length" :message="errorMessage(failure)" />

    <SharedSpinner v-if="loading" pane />
    <SharedLoadError
      v-else-if="failure && !rows.length"
      :message="errorMessage(failure) ?? undefined"
      @retry="refresh"
    />
    <SharedEmptyState v-else-if="!rows.length" :icon="Ticket" :title="$t('admin.promoCodes.empty')" />

    <Card v-else class="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.promoCodes.columns.code') }}</TableHead>
            <TableHead>{{ $t('admin.promoCodes.columns.plan') }}</TableHead>
            <TableHead class="text-right">{{ $t('admin.promoCodes.columns.duration') }}</TableHead>
            <TableHead class="text-right">{{ $t('admin.promoCodes.columns.redeemed') }}</TableHead>
            <TableHead>{{ $t('admin.promoCodes.columns.expires') }}</TableHead>
            <TableHead>{{ $t('admin.promoCodes.columns.note') }}</TableHead>
            <TableHead>{{ $t('admin.promoCodes.columns.active') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="row in rows" :key="row.id">
            <TableCell class="font-mono font-medium">{{ row.code }}</TableCell>
            <TableCell>{{ $t(`admin.promoCodes.plans.${row.plan}`) }}</TableCell>
            <TableCell class="text-right tabular-nums">{{
              $t('admin.promoCodes.days', { count: row.durationDays })
            }}</TableCell>
            <TableCell class="text-right tabular-nums"
              >{{ row.redeemedCount }} / {{ row.maxRedemptions ?? '∞' }}</TableCell
            >
            <TableCell class="whitespace-nowrap">{{ formatDate(row.expiresAt) }}</TableCell>
            <TableCell class="max-w-64 truncate">{{ row.note ?? '—' }}</TableCell>
            <TableCell>
              <Switch
                :model-value="row.active"
                :disabled="pending === row.id"
                :aria-label="$t('admin.promoCodes.columns.active')"
                @update:model-value="(value: boolean) => setActive(row, value)"
              />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>

    <CreateDialog
      v-model:open="open"
      v-model:form="form"
      :saving="saving"
      :failure="failure"
      @submit="submit"
    />
  </section>
</template>
