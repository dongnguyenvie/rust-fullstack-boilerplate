import { useDebounceFn, useDocumentVisibility, useEventListener } from '@vueuse/core';
import { onAppEvent } from '~/core/events/app-events';
import { useRealtimeEvent } from '~/core/api/realtime';
import { useItsAMatch } from '~/features/matches';
import { emitChatEvent } from '../chat-events';
import { useChatInbox } from './use-chat-inbox';
import { onBeforeUnmount, onMounted, watch, watchEffect } from 'vue';
import { useTitlePrefix } from '~/shared/composables/use-title-prefix';

/**
 * Live chat for the whole member app (CHA-13, CHA-15): the `messageAdded` and
 * `messageUnsent` (CHA-92) realtime events for every conversation keep the list, the
 * unread badge and the open conversation current. After a reconnect, a tab
 * focus or a match change everything is refetched, because no event is
 * assumed delivered. The unread count also leads the tab title. Called once,
 * from `ChatListener` in the app layout.
 */
export function useMessageEvents() {
  const inbox = useChatInbox();
  const itsAMatch = useItsAMatch();

  // Raised by calls (CHA-101, CHA-102) and safety (SAF-3), which never import the inbox.
  onAppEvent('chat.videoCalls', ({ conversationId, videoCalls }) =>
    inbox.applyVideoCalls(conversationId, videoCalls),
  );
  onAppEvent('user.blocked', ({ userId }) => {
    for (const conversation of inbox.items.value.filter((item) => item.otherUserId === userId)) {
      inbox.remove(conversation.id);
    }
  });

  // Focus and visibility often fire together; one refetch is enough.
  const resync = useDebounceFn(() => {
    void inbox.refresh();
    emitChatEvent({ type: 'resync' });
  }, 300);

  // Events missed while the socket was down are not replayed: refetch when it comes back.
  useRealtimeEvent(
    'messageAdded',
    (event) => {
      const message = event.data.message;
      // A conversation's first message: it joins the list and its match leaves the new-matches strip (CHA-3).
      if (!inbox.applyMessage(message).known) itsAMatch.changed();
      emitChatEvent({ type: 'message', message });
    },
    () => void resync(),
  );

  // CHA-92: the placeholder replaces the message by id, in the list preview and the open conversation.
  useRealtimeEvent('messageUnsent', (event) => {
    const message = event.data.message;
    inbox.applyUnsent(message);
    emitChatEvent({ type: 'unsent', message });
  });

  onMounted(() => void inbox.refresh());

  watch(itsAMatch.version, () => void inbox.refresh());
  useEventListener(window, 'focus', () => void resync());
  useEventListener(window, 'online', () => void resync());
  const visibility = useDocumentVisibility();
  watch(visibility, (state) => {
    if (state === 'visible') void resync();
  });

  const titlePrefix = useTitlePrefix();
  watchEffect(() => (titlePrefix.value = inbox.unreadLabel.value ? `(${inbox.unreadLabel.value})` : ''));
  onBeforeUnmount(() => (titlePrefix.value = ''));
}
