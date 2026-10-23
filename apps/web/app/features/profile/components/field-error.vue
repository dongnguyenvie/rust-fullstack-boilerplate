<script setup lang="ts">
import { ErrorCode } from '@repo/core';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { computed } from 'vue';
import { useI18n } from '#imports';
import SharedFormError from '~/shared/components/form-error.vue';

/** The translated message for one field's failure (PRO-38a, PRO-74, ENG-97), or nothing. */
const props = defineProps<{ failure?: ApiFailure; id?: string }>();

const { t, te } = useI18n();
const errorMessage = useErrorMessage('profile');
const message = computed(() => {
  const failure = props.failure;
  if (!failure) return null;
  // PRO-70..73: the rule that matched has its own text; any other rule reads as the code's text.
  const ruleKey = `profile.contactRules.${String(failure.extras.rule)}`;
  if (failure.code === ErrorCode.TEXT_CONTACT_INFO && te(ruleKey)) return t(ruleKey);
  return errorMessage(failure);
});
</script>

<template>
  <SharedFormError :id="id" :message="message" />
</template>
