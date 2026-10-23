<script setup lang="ts">
import { useClipboard } from '@vueuse/core';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { useInvite } from '../composables/use-invite';
import { computed, ref, watch } from 'vue';
import { useRoute } from '#imports';
import SharedFormError from '~/shared/components/form-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/shared/ui/card';
import { Input } from '~/shared/ui/input';
import { Skeleton } from '~/shared/ui/skeleton';

/** Invite a friend (SUB-36): the member's link with Copy, reward progress and entering a friend's code. */
const errorMessage = useErrorMessage('subscriptions.invite');
const { invite, loadFailure, failure, refresh, applyCode } = useInvite();
const { copy, copied } = useClipboard({ copiedDuring: 2000 });
const code = ref('');
const applying = ref(false);
const applied = ref(false);
const route = useRoute();

watch(
  invite,
  (value) => {
    if (value?.canApplyCode && !code.value && typeof route.query.code === 'string')
      code.value = route.query.code.toUpperCase();
  },
  { once: true },
);

async function onApply() {
  if (!code.value.trim() || applying.value) return;
  applying.value = true;
  applied.value = !(await applyCode(code.value));
  applying.value = false;
}
const errorText = computed(() => errorMessage(failure.value));
</script>

<template>
  <div class="flex flex-col gap-6">
    <SharedLoadError v-if="loadFailure" @retry="refresh" />
    <Skeleton v-else-if="!invite" class="h-40 w-full" />
    <template v-else>
      <Card>
        <CardHeader>
          <CardTitle>{{ $t('subscriptions.invite.yourLink') }}</CardTitle>
          <CardDescription>{{
            $t('subscriptions.invite.hint', { days: invite.rewardDays })
          }}</CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
          <div class="flex items-center gap-2">
            <Input
              :model-value="invite.link"
              readonly
              class="font-mono text-sm"
              @focus="($event.target as HTMLInputElement).select()"
            />
            <Button variant="primary" @click="copy(invite.link)">{{
              copied ? $t('subscriptions.invite.copied') : $t('subscriptions.invite.copy')
            }}</Button>
          </div>
          <p class="text-sm text-muted-foreground">
            {{ $t('subscriptions.invite.yourCode') }}:
            <span class="font-mono font-semibold">{{ invite.code }}</span>
          </p>
          <p class="text-sm font-medium">
            {{ $t('subscriptions.invite.progress', { done: invite.rewardedCount, max: invite.maxRewards }) }}
          </p>
          <p v-if="invite.pendingCount" class="text-sm text-muted-foreground">
            {{ $t('subscriptions.invite.pending', { count: invite.pendingCount }) }}
          </p>
        </CardContent>
      </Card>
      <Card v-if="invite.canApplyCode || applied || invite.invited">
        <CardHeader>
          <CardTitle>{{ $t('subscriptions.invite.haveCode') }}</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-3">
          <p v-if="applied" class="text-sm">{{ $t('subscriptions.invite.applied') }}</p>
          <p v-else-if="invite.invited" class="text-sm text-muted-foreground">
            {{ $t('subscriptions.invite.invitedNote') }}
          </p>
          <form v-else class="flex items-center gap-2" @submit.prevent="onApply">
            <Input
              v-model="code"
              :placeholder="$t('subscriptions.invite.enterCode')"
              maxlength="16"
              autocapitalize="characters"
              class="font-mono placeholder:font-sans"
            />
            <Button type="submit" variant="plum" :disabled="applying || !code.trim()">{{
              $t('subscriptions.invite.apply')
            }}</Button>
          </form>
          <SharedFormError :message="errorText" />
        </CardContent>
      </Card>
    </template>
  </div>
</template>
