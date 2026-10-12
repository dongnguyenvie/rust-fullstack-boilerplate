<script setup lang="ts">
import { useMutation, useQuery } from 'villus';
import { MarketingEmailConsentDocument, MemberConsentSource, SetMarketingEmailOptInDocument } from '~/graphql';

/** MKT-4: the marketing email switch, saved at once and switched back if the save fails. */
const { t } = useI18n();
const query = useQuery({ query: MarketingEmailConsentDocument, fetchOnMount: false });
const save = useMutation(SetMarketingEmailOptInDocument);
const optIn = ref(false);
const loaded = ref(false);
const saving = ref(false);

onMounted(async () => {
  const result = await query.execute();
  optIn.value = !!result.data?.marketingEmailConsent.consent.optIn;
  loaded.value = !result.error;
});

async function choose(value: boolean) {
  const previous = optIn.value;
  optIn.value = value;
  saving.value = true;
  const result = await save.execute({ input: { optIn: value, source: MemberConsentSource.SETTINGS } });
  saving.value = false;
  if (result.error || !result.data) {
    optIn.value = previous;
    pushAlert(t('settings.marketingEmail.saveFailed'), { status: 'error' });
    return;
  }
  optIn.value = result.data.setMarketingEmailOptIn.consent.optIn;
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <label class="flex items-center justify-between gap-4">
      <span class="font-medium">{{ $t('settings.marketingEmail.label') }}</span>
      <Switch :model-value="optIn" :disabled="!loaded || saving" @update:model-value="(value: boolean) => choose(value)" />
    </label>
    <p class="text-sm text-muted-foreground">{{ $t('settings.marketingEmail.consent') }}</p>
  </div>
</template>
