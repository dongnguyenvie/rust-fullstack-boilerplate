import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useClient, useSubscription } from 'urql';
import { MatchRemovedSubscription } from '@/features/matches';
import { onWsReconnect } from '@/lib/graphql';
import { MessageAddedSubscription, MessageUnsentSubscription } from './chat.graphql';
import { applyMessage, applyUnsent, closeConversation, loadUnread, useConversations, type ChatMessage } from './conversations-store';

type Listener = { message: (message: ChatMessage) => void; unsent: (message: ChatMessage) => void; resync: () => void };
const screens = new Set<Listener>();

/** The open chat screen hears new messages and resync requests from the one socket subscription. */
export function onChatEvents(listener: Listener) {
  screens.add(listener);
  return () => void screens.delete(listener);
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

  useSubscription({ query: MessageAddedSubscription }, (_prev, data) => {
    const message = data.messageAdded;
    // First message of a conversation: not listed yet, so the list and the badge come from the API.
    if (!applyMessage(message)) {
      void refresh(true);
      void loadUnread(client);
    }
    screens.forEach((s) => s.message(message));
    return data;
  });
  // CHA-92: the placeholder replaces the bubble and, as the last message, the preview. An unread one stops counting (CHA-91).
  useSubscription({ query: MessageUnsentSubscription }, (_prev, data) => {
    const message = data.messageUnsent;
    if (applyUnsent(message)) {
      void refresh(true);
      void loadUnread(client);
    }
    screens.forEach((s) => s.unsent(message));
    return data;
  });
  useSubscription({ query: MatchRemovedSubscription }, (_prev, data) => {
    closeConversation({ matchId: data.matchRemoved.matchId });
    return data;
  });

  useEffect(() => {
    const resync = () => {
      void refresh(true);
      void loadUnread(client);
      screens.forEach((s) => s.resync());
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
