import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useClient } from 'urql';
import { MatchRemovedDocument, MessageAddedDocument, MessageUnsentDocument } from '@/graphql';
import { onWsReconnect, useSubscriptionEvent } from '@/core/graphql';
import { createEmitter } from '@/core/store';
import {
  applyMessage,
  applyUnsent,
  closeConversation,
  loadUnread,
  useConversations,
} from './conversations-store';
import type { ChatMessage } from './types';

type Listener = {
  message: (message: ChatMessage) => void;
  unsent: (message: ChatMessage) => void;
  resync: () => void;
};
type ChatEvent = { type: 'message' | 'unsent'; message: ChatMessage } | { type: 'resync' };
const events = createEmitter<[event: ChatEvent]>();

/** The open chat screen hears new messages and resync requests from the one socket subscription. */
export function onChatEvents(listener: Listener) {
  return events.on((event) =>
    event.type === 'resync' ? listener.resync() : listener[event.type](event.message),
  );
}

/**
 * Realtime for chats while signed in (CHA-13, CHA-15): one `messageAdded` for all
 * conversations feeds the list, the badge and the open chat; an ended match closes its
 * conversation; a socket reconnect or the app coming to the foreground refetches.
 * Mounted once under the tabs; renders nothing.
 */
export function ChatEvents() {
  const client = useClient();
  const { refresh } = useConversations();

  useSubscriptionEvent({ query: MessageAddedDocument, variables: { input: {} } }, (data) => {
    const message = data.messageAdded.message;
    // First message of a conversation: not listed yet, so the list and the badge come from the API.
    if (!applyMessage(message)) {
      void refresh(true);
      void loadUnread(client);
    }
    events.emit({ type: 'message', message });
  });
  // CHA-92: the placeholder replaces the bubble and, as the last message, the preview. An unread one stops counting (CHA-91).
  useSubscriptionEvent({ query: MessageUnsentDocument, variables: { input: {} } }, (data) => {
    const message = data.messageUnsent.message;
    if (applyUnsent(message)) {
      void refresh(true);
      void loadUnread(client);
    }
    events.emit({ type: 'unsent', message });
  });
  useSubscriptionEvent({ query: MatchRemovedDocument }, (data) => {
    closeConversation({ matchId: data.matchRemoved.matchId });
  });

  useEffect(() => {
    const resync = () => {
      void refresh(true);
      void loadUnread(client);
      events.emit({ type: 'resync' });
    };
    resync();
    const off = onWsReconnect(resync);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') resync();
    });
    return () => {
      off();
      sub.remove();
    };
  }, [client, refresh]);

  return null;
}
