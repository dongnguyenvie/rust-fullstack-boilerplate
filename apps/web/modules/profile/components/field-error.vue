<script setup lang="ts">
import { useErrorMessage } from '~/modules/graphql/use-error-message';
import type { FieldError } from '../composables/use-profile-editor';

/** The translated message for one field's error (PRO-38a, PRO-74, ENG-97), or nothing. */
const props = defineProps<{ error?: FieldError; id?: string }>();

const { t, te } = useI18n();
const errorMessage = useErrorMessage('profile');
const message = computed(() => {
  const error = props.error;
  if (!error) return null;
  const params = error.params ?? {};
  // PRO-70..73: the rule that matched has its own text; any other rule reads as the code's text.
  const ruleKey = `profile.contactRules.${String(params.rule)}`;
  if (error.code === 'TEXT_CONTACT_INFO' && te(ruleKey)) return t(ruleKey);
  return errorMessage({ code: error.code, extras: params });
});
</script>

<template>
  <p v-if="message" :id="id" class="text-sm text-destructive" role="alert">{{ message }}</p>
</template>
