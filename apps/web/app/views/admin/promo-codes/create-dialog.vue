<script setup lang="ts">
import { useAdminErrorMessage } from '~/features/admin/composables/use-admin-error-message';
import { PROMO_PLANS, type PromoCodeForm } from '~/features/admin-promo-codes/promo-code-form';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import SharedFormError from '~/shared/components/form-error.vue';
import SharedSpinner from '~/shared/components/spinner.vue';
import { Button } from '~/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/shared/ui/dialog';
import { Input } from '~/shared/ui/input';
import { Label } from '~/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/shared/ui/select';

defineProps<{ saving: boolean; failure: ApiFailure | null }>();
const open = defineModel<boolean>('open', { required: true });
const form = defineModel<PromoCodeForm>('form', { required: true });
const emit = defineEmits<{ submit: [] }>();

const errorMessage = useAdminErrorMessage();
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ $t('admin.promoCodes.new') }}</DialogTitle>
        <DialogDescription>{{ $t('admin.promoCodes.hint') }}</DialogDescription>
      </DialogHeader>
      <form class="space-y-4" @submit.prevent="emit('submit')">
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
</template>
