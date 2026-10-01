import { graphql } from '@/graphql';

/** One GIF from the provider (CHA-72, CHA-73). */
export const GifFields = graphql(`
  fragment GifFields on Gif {
    id
    url
    stillUrl
    width
    height
    title
  }
`);

/** CHA-101: both video call switches of a conversation. */
export const VideoCallSettingsFields = graphql(`
  fragment VideoCallSettingsFields on VideoCallSettings {
    mine
    theirs
    unlocked
  }
`);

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
    gif {
      ...GifFields
    }
    voiceUrl
    voiceDurationMs
    voiceWaveform
    call {
      id
      status
      durationS
    }
    unsentAt
    unsendableUntil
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
    videoCalls {
      ...VideoCallSettingsFields
    }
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

/** CHA-82: private presigned PUT for a voice note. */
export const CreateChatVoiceUploadMutation = graphql(`
  mutation CreateChatVoiceUpload($input: CreateChatVoiceUploadInput!) {
    createChatVoiceUpload(input: $input) {
      uploadId
      uploadUrl
    }
  }
`);

/** CHA-90: the placeholder comes back with `unsentAt` set and no content. */
export const UnsendMessageMutation = graphql(`
  mutation UnsendMessage($messageId: ID!) {
    unsendMessage(messageId: $messageId) {
      ...ChatMessageFields
    }
  }
`);

/** CHA-72: the picker's first view. */
export const TrendingGifsQuery = graphql(`
  query TrendingGifs($first: Int, $offset: Int) {
    trendingGifs(first: $first, offset: $offset) {
      data {
        ...GifFields
      }
      nextOffset
    }
  }
`);

export const SearchGifsQuery = graphql(`
  query SearchGifs($query: String!, $first: Int, $offset: Int, $locale: String) {
    searchGifs(query: $query, first: $first, offset: $offset, locale: $locale) {
      data {
        ...GifFields
      }
      nextOffset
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

/** CHA-92: an unsent message in any of my conversations, as its placeholder. */
export const MessageUnsentSubscription = graphql(`
  subscription MessageUnsent {
    messageUnsent {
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
