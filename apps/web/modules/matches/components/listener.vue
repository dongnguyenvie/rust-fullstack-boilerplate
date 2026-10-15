<script setup lang="ts">
import { useItsAMatch } from '../composables/use-its-a-match';
import { useQuery, useSubscription } from 'villus';
import {
  MatchCreatedDocument,
  MatchRemovedDocument,
  UnseenMatchesDocument,
  type MatchCreatedSubscription,
  type MatchRemovedSubscription,
} from '~/graphql';
import { toCard } from '../matches-types';

/**
 * Live match events for the whole member app (MAT-40, MAT-41), mounted once
 * in the app layout with the "It's a match" dialog. A new match opens the
 * dialog; an ended one drops out of every open list, silently (MAT-31).
 */
const itsAMatch = useItsAMatch();

/** MAT-12: on app open, replay "It's a match" for at most this many unseen matches; the rest keep the "new" dot. */
const REPLAY_MAX = 3;
const unseen = useQuery({ query: UnseenMatchesDocument, cachePolicy: 'network-only', fetchOnMount: false });
onMounted(async () => {
  await unseen.execute();
  for (const match of (unseen.data.value?.unseenMatches.matches ?? []).slice(0, REPLAY_MAX)) {
    itsAMatch.show({
      matchId: match.id,
      conversationId: match.conversationId ?? null,
      isSuperLike: match.isSuperLike,
      other: toCard(match.other),
    });
  }
});

useSubscription<MatchCreatedSubscription, MatchCreatedSubscription | null>({ query: MatchCreatedDocument }, ({ data }) => {
  const match = data?.matchCreated.match;
  if (match) {
    itsAMatch.show({
      matchId: match.id,
      conversationId: match.conversationId ?? null,
      isSuperLike: match.isSuperLike,
      other: toCard(match.other),
    });
  }
  return data ?? null;
});

useSubscription<MatchRemovedSubscription, MatchRemovedSubscription | null>({ query: MatchRemovedDocument }, ({ data }) => {
  const removed = data?.matchRemoved;
  if (removed) itsAMatch.removed(removed.matchId);
  return data ?? null;
});
</script>

<template>
  <MatchesItsAMatchDialog />
</template>
