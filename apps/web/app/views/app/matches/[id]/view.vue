<script setup lang="ts">
import { useMatch } from '~/features/matches/composables/use-match';
import { useMarkMatchSeen } from '~/features/matches/composables/use-mark-match-seen';
import { useNow } from '@vueuse/core';
import { ArrowLeft, HeartOff, Hourglass, MessageCircle } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { ReportContext } from '~/graphql';
import { AnalyticsEvent, track } from '~/core/analytics/analytics';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { matchExpiry, timeLeftParts, toCard } from '~/features/matches/matches-types';
import { computed, onMounted, ref } from 'vue';
import { navigateTo, useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import { pushAlert } from '~/core/shell/alerts-store';
import MatchesUnmatchDialog from '~/features/matches/components/unmatch-dialog.vue';
import ProfileCardFullProfile from '~/features/profile-card/components/full-profile.vue';
import SafetyActionsMenu from '~/features/safety/components/actions-menu.vue';
import SharedEmptyState from '~/shared/components/empty-state.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';

const { t } = useI18n();
const errorMessage = useErrorMessage('matches');
const props = defineProps<{ id: string }>();
const id = computed(() => props.id);

/** MAT-13: the push target; also the match profile with Unmatch (MAT-30). MAT-31: refetched when the match changes. */
const { match, loading, failure, gone, refresh, extend, extending } = useMatch(() => id.value);
const card = computed(() => (match.value ? toCard(match.value.other) : null));
const photoIndex = ref(0);
const unmatchOpen = ref(false);

useHead({ title: () => match.value?.other.firstName ?? t('matches.detail.title') });

// MAT-12: opening the match profile counts as seeing it.
const { markSeen } = useMarkMatchSeen();
onMounted(() => {
  track(AnalyticsEvent.PROFILE_OPENED, { source: 'match' });
  markSeen(id.value);
});

// MAT-67: "Expires in {time}" and, once per match, "Extend 24 h".
// MAT-67: match countdowns move once a minute.
const now = useNow({ interval: 60_000 });
const expiry = computed(() => (match.value ? matchExpiry(match.value, now.value.getTime()) : null));
const expiresInLabel = computed(() => {
  if (!expiry.value || expiry.value.leftMs <= 0) return null;
  const { key, params } = timeLeftParts(expiry.value.leftMs);
  return t('matches.expiry.expiresIn', { time: t(key, params) });
});
async function extendMatch() {
  const extendFailure = await extend();
  if (extendFailure) {
    pushAlert(errorMessage(extendFailure), { status: 'error' });
    return;
  }
  pushAlert(t('matches.expiry.extended'), { status: 'success' });
}

function messageTo() {
  return match.value?.conversationId ? ROUTES.app.chatDetail(match.value.conversationId) : ROUTES.app.chats;
}
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <div class="flex items-center justify-between gap-2">
      <NuxtLink
        :to="ROUTES.app.matches"
        class="flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft class="size-4" />
        {{ $t('matches.back') }}
      </NuxtLink>
      <SafetyActionsMenu
        v-if="match && card"
        :target="{
          userId: match.other.userId,
          name: card.firstName ?? null,
          context: ReportContext.MATCH,
          conversationId: match.conversationId,
          leaveTo: ROUTES.app.matches,
        }"
      />
    </div>

    <Skeleton v-if="loading && !match" class="aspect-[3/4] w-full max-w-md self-center rounded-[1.625rem]" />

    <SharedEmptyState
      v-else-if="gone"
      :icon="HeartOff"
      :title="$t('matches.gone.title')"
      :description="$t('matches.gone.body')"
    >
      <Button as-child class="rounded-full">
        <NuxtLink :to="ROUTES.app.matches">{{ $t('matches.back') }}</NuxtLink>
      </Button>
    </SharedEmptyState>

    <SharedLoadError v-else-if="failure || !card" @retry="refresh" />

    <div v-else class="mx-auto flex w-full max-w-md flex-col gap-4">
      <ProfileCardFullProfile v-model:photo-index="photoIndex" :profile="card" />
      <div
        v-if="expiresInLabel"
        class="flex items-center justify-between gap-3 rounded-lg bg-muted px-4 py-3"
      >
        <span
          class="flex items-center gap-2 text-sm font-semibold"
          :class="expiry?.soon ? 'text-destructive' : ''"
        >
          <Hourglass class="size-4" />
          {{ expiresInLabel }}
        </span>
        <Button
          v-if="match?.canExtend"
          size="sm"
          variant="outline"
          class="rounded-full"
          :disabled="extending"
          @click="extendMatch"
        >
          {{ $t('matches.expiry.extend') }}
        </Button>
      </div>
      <Button as-child size="lg" class="rounded-full">
        <NuxtLink :to="messageTo()">
          <MessageCircle class="size-4" />
          {{ $t('matches.itsAMatch.sendMessage') }}
        </NuxtLink>
      </Button>
      <Button
        variant="ghost"
        class="rounded-full text-destructive hover:text-destructive"
        @click="unmatchOpen = true"
      >
        {{ $t('matches.unmatch.action', { name: card.firstName ?? '' }) }}
      </Button>
      <MatchesUnmatchDialog
        v-model:open="unmatchOpen"
        :match-id="id"
        :name="card.firstName"
        @unmatched="navigateTo(ROUTES.app.matches)"
      />
    </div>
  </section>
</template>
