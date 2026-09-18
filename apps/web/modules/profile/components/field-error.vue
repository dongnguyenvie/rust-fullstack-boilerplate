<script setup lang="ts">
import type { FieldError } from '../composables/use-profile-editor';

/** The translated message for one field's error (PRO-38a, PRO-74), or nothing. */
const props = defineProps<{ error?: FieldError; id?: string }>();

const { t, te } = useI18n();
const message = computed(() => {
  const error = props.error;
  if (!error) return null;
  const params = error.params ?? {};
  if (error.code === 'TEXT_CONTACT_INFO') {
    const key = `profile.errors.TEXT_CONTACT_INFO.${String(params.rule)}`;
    return t(te(key) ? key : 'profile.errors.TEXT_CONTACT_INFO.generic');
  }
  const key = `profile.errors.${error.code}`;
  return te(key) ? t(key, params) : t('profile.errors.generic');
});
</script>

<template>
  <p v-if="message" :id="id" class="text-sm text-destructive" role="alert">{{ message }}</p>
</template>
