import { ErrorCode } from '@repo/core';
import { extendMatch, match as fetchMatch } from '~/core/api/__generated__/member/matches/matches';
import { errorFailure, WebErrorCode, type ApiFailure } from '~/core/api/api-errors';
import type { MatchItem } from '../matches-types';
import { useItsAMatch } from './use-its-a-match';
import { withConversation } from './match-conversations';
import { computed, onMounted, ref, watch } from 'vue';

/**
 * One match (MAT-13: the push target; also the match profile with Unmatch,
 * MAT-30), refetched when a match changes (MAT-31), and its one "Extend 24 h"
 * (MAT-67).
 */
export function useMatch(id: () => string) {
  const itsAMatch = useItsAMatch();
  const match = ref<MatchItem | null>(null);
  const loading = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const gone = computed(() => failure.value?.code === ErrorCode.NOT_FOUND);
  /** The latest request wins, so a slow answer for an earlier id never replaces a newer one. */
  let run = 0;

  async function refresh() {
    const current = ++run;
    loading.value = true;
    try {
      const { match: found } = await fetchMatch(id());
      const item = await withConversation(found);
      if (current !== run) return;
      match.value = item;
      failure.value = null;
    } catch (error) {
      if (current === run) failure.value = errorFailure(error);
    } finally {
      if (current === run) loading.value = false;
    }
  }

  onMounted(refresh);
  watch(id, () => {
    match.value = null;
    void refresh();
  });
  watch(itsAMatch.version, () => void refresh());

  const extending = ref(false);

  async function extend(): Promise<ApiFailure | null> {
    extending.value = true;
    try {
      const { match: extended } = await extendMatch(id());
      match.value = { conversationId: null, lastMessage: null, ...match.value, ...extended };
      itsAMatch.changed();
      return null;
    } catch (error) {
      const extendFailure = errorFailure(error);
      // The match may have changed (extended by the other member, a message, or ended).
      if (extendFailure.code !== WebErrorCode.NETWORK) void refresh();
      return extendFailure;
    } finally {
      extending.value = false;
    }
  }

  return { match, loading, failure, gone, refresh, extend, extending };
}
