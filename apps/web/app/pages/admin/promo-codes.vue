<script setup lang="ts">
import { Plus, Ticket } from 'lucide-vue-next';
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { useAdminFormat } from '~/features/admin/composables/use-admin-format';
import { useAdminPromoCodes } from '~/features/admin-promo-codes/composables/use-admin-promo-codes';
import { emptyPromoCodeForm, PROMO_PLANS } from '~/features/admin-promo-codes/promo-code-form';

/** Promo codes (subscriptions.md SUB-28): redeemed / max, expiry and the active switch, plus a create form. */
definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const errorMessage = useAdminErrorMessage();
const { formatDate } = useAdminFormat();

useHead({ title: () => t('admin.promoCodes.title') });

const { rows, loading, saving, pending, failure, refresh, create, setActive } = useAdminPromoCodes();
const form = reactive(emptyPromoCodeForm());
const open = ref(false);

async function submit() {
  if (!(await create(form))) {
    Object.assign(form, emptyPromoCodeForm());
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

    <Dialog v-model:open="open">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ $t('admin.promoCodes.new') }}</DialogTitle>
          <DialogDescription>{{ $t('admin.promoCodes.hint') }}</DialogDescription>
        </DialogHeader>
        <form class="space-y-4" @submit.prevent="submit">
          <div class="space-y-1.5">
            <Label for="promo-code">{{ $t('admin.promoCodes.columns.code') }}</Label>
            <Input
              id="promo-code"
              v-model="form.code"
              required
              minlength="4"
              maxlength="32"
              pattern="[A-Za-z0-9]{4,32}"
              autocapitalize="characters"
              class="font-mono uppercase"
            />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label>{{ $t('admin.promoCodes.columns.plan') }}</Label>
              <Select v-model="form.plan">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="plan in PROMO_PLANS" :key="plan" :value="plan">{{
                    $t(`admin.promoCodes.plans.${plan}`)
                  }}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div class="space-y-1.5">
              <Label for="promo-days">{{ $t('admin.promoCodes.columns.duration') }}</Label>
              <Input
                id="promo-days"
                v-model.number="form.durationDays"
                type="number"
                min="1"
                max="365"
                required
              />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label for="promo-max">{{ $t('admin.promoCodes.maxRedemptions') }}</Label>
              <Input
                id="promo-max"
                v-model="form.maxRedemptions"
                type="number"
                min="1"
                :placeholder="$t('admin.promoCodes.unlimited')"
              />
            </div>
            <div class="space-y-1.5">
              <Label for="promo-expires">{{ $t('admin.promoCodes.columns.expires') }}</Label>
              <Input id="promo-expires" v-model="form.expiresOn" type="date" />
            </div>
          </div>
          <div class="space-y-1.5">
            <Label for="promo-note">{{ $t('admin.promoCodes.columns.note') }}</Label>
            <Input id="promo-note" v-model="form.note" maxlength="200" />
          </div>
          <SharedFormError v-if="failure" :message="errorMessage(failure)" />
          <DialogFooter>
            <Button type="button" variant="ghost" @click="open = false">{{
              $t('admin.promoCodes.cancel')
            }}</Button>
            <Button type="submit" :disabled="saving">
              <SharedSpinner v-if="saving" />
              {{ $t('admin.promoCodes.create') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>
</template>
