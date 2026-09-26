import { graphql } from '@/graphql';

/** One message as the chat screen and the list preview show it (CHA-5, CHA-11). */
export const ChatMessageFields = graphql(`
  fragment ChatMessageFields on ChatMessage {
    id
    conversationId
    clientMessageId
    senderId
    kind
    text
    photoUrl
    mine
    status
    createdAt
  }
`);

/** One row of the conversation list, also the chat screen header (CHA-22). */
export const ConversationFields = graphql(`
  fragment ConversationFields on ChatConversation {
    id
    matchId
    otherUserId
    lastMessageAt
    unreadCount
    otherLastReadMessageId
    lastMessage {
      ...ChatMessageFields
    }
    other {
      ...MatchProfileFields
    }
  }
`);

export const ConversationsQuery = graphql(`
  query Conversations($first: Int, $after: String) {
    conversations(first: $first, after: $after) {
      data {
        ...ConversationFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const ConversationQuery = graphql(`
  query Conversation($conversationId: ID!) {
    conversation(conversationId: $conversationId) {
      ...ConversationFields
    }
  }
`);

export const MessagesQuery = graphql(`
  query Messages($conversationId: ID!, $first: Int, $before: ID, $after: ID) {
    messages(conversationId: $conversationId, first: $first, before: $before, after: $after) {
      data {
        ...ChatMessageFields
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
      }
    }
  }
`);

export const UnreadSummaryQuery = graphql(`
  query UnreadSummary {
    unreadSummary {
      conversations
      messages
    }
  }
`);

export const SendMessageMutation = graphql(`
  mutation SendMessage($input: SendMessageInput!) {
    sendMessage(input: $input) {
      ...ChatMessageFields
    }
  }
`);

/** CHA-50: suggested openers; `[]` once the conversation has a message. */
export const IcebreakersQuery = graphql(`
  query Icebreakers($conversationId: ID!, $locale: String) {
    icebreakers(conversationId: $conversationId, locale: $locale) {
      key
      text
    }
  }
`);

export const CreateChatPhotoUploadMutation = graphql(`
  mutation CreateChatPhotoUpload($input: CreateChatPhotoUploadInput!) {
    createChatPhotoUpload(input: $input) {
      uploadId
      uploadUrl
    }
  }
`);

export const MarkConversationReadMutation = graphql(`
  mutation MarkConversationRead($conversationId: ID!, $messageId: ID!) {
    markConversationRead(conversationId: $conversationId, messageId: $messageId) {
      conversationId
      userId
      lastReadMessageId
    }
  }
`);

export const SetTypingMutation = graphql(`
  mutation SetTyping($conversationId: ID!, $isTyping: Boolean!) {
    setTyping(conversationId: $conversationId, isTyping: $isTyping)
  }
`);

/** All my conversations (no `conversationId`): feeds the list, the badge and the open chat. */
export const MessageAddedSubscription = graphql(`
  subscription MessageAdded {
    messageAdded {
      ...ChatMessageFields
    }
  }
`);

export const TypingChangedSubscription = graphql(`
  subscription TypingChanged($conversationId: ID!) {
    typingChanged(conversationId: $conversationId) {
      userId
      isTyping
    }
  }
`);

export const ConversationReadSubscription = graphql(`
  subscription ConversationRead($conversationId: ID!) {
    conversationRead(conversationId: $conversationId) {
      userId
      lastReadMessageId
    }
  }
`);
