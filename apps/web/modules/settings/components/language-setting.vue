<script setup lang="ts">
import { useMutation } from 'villus';
import { Locale, UpdateLocaleDocument } from '~/graphql/graphql';

/**
 * APP-3 / WEB-12a: the UI switches at once and the choice is kept on the
 * device (`hf_locale`) and on the account (`updateLocale`), which sets the
 * language of emails and of the app on other devices.
 */
const { locale, locales, choose } = useLocalePreference();
const update = useMutation(UpdateLocaleDocument);
const failed = ref(false);

async function select(code: string) {
  if (code === locale.value) return;
  failed.value = false;
  await choose(code);
  const { error } = await update.execute({ input: { locale: code === 'vi' ? Locale.VI : Locale.EN } });
  failed.value = !!error;
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="$t('settings.language.title')">
      <button
        v-for="l in locales"
        :key="l.code"
        type="button"
        role="radio"
        class="rounded-full border px-4 py-1.5 text-sm transition-colors"
        :class="locale === l.code ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'"
        :aria-checked="locale === l.code"
        @click="select(l.code)"
      >
        {{ l.name }}
      </button>
    </div>
    <p v-if="failed" class="text-sm text-destructive" role="alert">{{ $t('settings.language.saveFailed') }}</p>
  </div>
</template>
