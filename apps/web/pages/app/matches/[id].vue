<script setup lang="ts">
import { useItsAMatch } from '~/modules/matches/composables/use-its-a-match';
import { ErrorCode } from '@repo/core';
import { useNow } from '@vueuse/core';
import { ArrowLeft, HeartOff, Hourglass, MessageCircle } from 'lucide-vue-next';
import { useMutation, useQuery } from 'villus';
import { ROUTES } from '~/config/routes';
import { ExtendMatchDocument, MarkMatchSeenDocument, MatchDocument, ReportContext } from '~/graphql';
import { AnalyticsEvent, track } from '~/core/analytics/analytics';
import { operationFailure, WebErrorCode } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { matchExpiry, timeLeftParts, toCard } from '~/modules/matches/matches-types';

definePageMeta({ layout: 'app' });

const { t } = useI18n();
const errorMessage = useErrorMessage('matches');
const route = useRoute();
const id = computed(() => String(route.params.id));

/** MAT-13: the push target; also the match profile with Unmatch (MAT-30). */
const query = useQuery({ query: MatchDocument, variables: () => ({ input: { id: id.value } }), cachePolicy: 'network-only' });
const match = computed(() => query.data.value?.match.match ?? null);
const card = computed(() => (match.value ? toCard(match.value.other) : null));
const gone = computed(() => !!query.error.value && operationFailure(query.error.value).code === ErrorCode.NOT_FOUND);
const photoIndex = ref(0);
const unmatchOpen = ref(false);

useHead({ title: () => match.value?.other.firstName ?? t('matches.detail.title') });

// MAT-31: the match ended while this page was open.
const { version } = useItsAMatch();
watch(version, () => void query.execute());

// MAT-12: opening the match profile counts as seeing it.
const markSeen = useMutation(MarkMatchSeenDocument);
onMounted(() => {
  track(AnalyticsEvent.PROFILE_OPENED, { source: 'match' });
  void markSeen.execute({ input: { matchId: id.value } });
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
const extend = useMutation(ExtendMatchDocument);
const itsAMatch = useItsAMatch();

async function extendMatch() {
  const { data, error } = await extend.execute({ input: { matchId: id.value } });
  if (error || !data) {
    const failure = operationFailure(error);
    pushAlert(errorMessage(failure), { status: 'error' });
    // The match may have changed (extended by the other member, a message, or ended).
    if (failure.code !== WebErrorCode.NETWORK) void query.execute();
    return;
  }
  query.data.value = { match: data.extendMatch };
  itsAMatch.changed();
  pushAlert(t('matches.expiry.extended'), { status: 'success' });
}

function messageTo() {
  return match.value?.conversationId ? ROUTES.app.conversation(match.value.conversationId) : ROUTES.app.chats;
}
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <div class="flex items-center justify-between gap-2">
      <NuxtLink :to="ROUTES.app.matches" class="flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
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

    <Skeleton v-if="query.isFetching.value && !match" class="aspect-[3/4] w-full max-w-md self-center rounded-[1.625rem]" />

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

    <SharedLoadError v-else-if="query.error.value || !card" @retry="query.execute" />

    <div v-else class="mx-auto flex w-full max-w-md flex-col gap-4">
      <ProfileCardFullProfile v-model:photo-index="photoIndex" :profile="card" />
      <div v-if="expiresInLabel" class="flex items-center justify-between gap-3 rounded-lg bg-muted px-4 py-3">
        <span class="flex items-center gap-2 text-sm font-semibold" :class="expiry?.soon ? 'text-destructive' : ''">
          <Hourglass class="size-4" />
          {{ expiresInLabel }}
        </span>
        <Button
          v-if="match?.canExtend"
          size="sm"
          variant="outline"
          class="rounded-full"
          :disabled="extend.isFetching.value"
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
      <Button variant="ghost" class="rounded-full text-destructive hover:text-destructive" @click="unmatchOpen = true">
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
