<script setup lang="ts">
import { useSubscription } from 'villus';
import {
  MatchCreatedDocument,
  MatchRemovedDocument,
  type MatchCreatedSubscription,
  type MatchRemovedSubscription,
} from '~/graphql/graphql';
import { toCard } from '../matches-types';

/**
 * Live match events for the whole member app (MAT-40, MAT-41), mounted once
 * in the app layout with the "It's a match" dialog. A new match opens the
 * dialog; an ended one drops out of every open list, silently (MAT-31).
 */
const itsAMatch = useItsAMatch();

useSubscription<MatchCreatedSubscription, MatchCreatedSubscription | null>({ query: MatchCreatedDocument }, ({ data }) => {
  const match = data?.matchCreated;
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
