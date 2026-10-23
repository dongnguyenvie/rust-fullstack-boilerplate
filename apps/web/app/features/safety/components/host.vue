<script setup lang="ts">
import { useChatInbox } from '~/features/chat/composables/use-chat-inbox';
import { useItsAMatch } from '~/features/matches/composables/use-its-a-match';
import { useSafety } from '../composables/use-safety';
import type { SafetyTarget } from '../safety-types';

/**
 * The block and report dialogs, mounted once in the app layout (WEB-67).
 * Once the API has blocked (a report blocks too, SAF-10), the person leaves
 * every list of this tab at once (SAF-3): the deck, likes-you and matches
 * drop them through `useSafety().blocked`, their conversation leaves the
 * inbox, the lists refetch, and the page that opened the dialog is left for
 * `target.leaveTo`.
 */
const safety = useSafety();
const inbox = useChatInbox();
const itsAMatch = useItsAMatch();

// Kept through the closing animation, after `dialog` is cleared.
const target = ref<SafetyTarget | null>(null);
watch(safety.dialog, (dialog) => {
  if (dialog) target.value = dialog.target;
});

function openModel(kind: 'block' | 'report') {
  return computed({
    get: () => safety.dialog.value?.kind === kind,
    set: (open) => {
      if (!open) safety.close();
    },
  });
}
const blockOpen = openModel('block');
const reportOpen = openModel('report');

function evict() {
  const gone = target.value;
  if (!gone) return;
  safety.markBlocked(gone.userId);
  for (const conversation of inbox.items.value.filter((item) => item.otherUserId === gone.userId)) {
    inbox.remove(conversation.id);
  }
  itsAMatch.changed();
  if (gone.leaveTo) void navigateTo(gone.leaveTo, { replace: true });
}
</script>

<template>
  <template v-if="target">
    <SafetyBlockDialog v-model:open="blockOpen" :target="target" @blocked="evict" />
    <SafetyReportDialog v-model:open="reportOpen" :target="target" @blocked="evict" />
  </template>
</template>
