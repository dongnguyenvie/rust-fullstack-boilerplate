import { graphql } from '@/graphql';

/** One video call as the call screen shows it (chat.md Video call, CHA-108). */
export const CallFields = graphql(`
  fragment CallFields on Call {
    id
    conversationId
    callerId
    calleeId
    status
    endReason
    outgoing
    createdAt
    answeredAt
    endedAt
    durationS
    other {
      userId
      firstName
      photos {
        id
        url
      }
    }
  }
`);

/** CHA-104, CHA-105: how to reach the provider room; `url` is null for the stub (CHA-106). */
export const CallJoinFields = graphql(`
  fragment CallJoinFields on CallJoin {
    provider
    url
    token
    room
    expiresAt
  }
`);

/** CHA-100..102: my switch in one conversation. */
export const SetVideoCallsMutation = graphql(`
  mutation SetVideoCalls($conversationId: ID!, $enabled: Boolean!) {
    setVideoCalls(conversationId: $conversationId, enabled: $enabled) {
      ...VideoCallSettingsFields
    }
  }
`);

/** CHA-109: rings the other member; the caller connects with `join` at once. */
export const StartCallMutation = graphql(`
  mutation StartCall($conversationId: ID!) {
    startCall(conversationId: $conversationId) {
      ...CallFields
      join {
        ...CallJoinFields
      }
    }
  }
`);

/** CHA-111: the callee's join while ringing; unchanged otherwise. */
export const AnswerCallMutation = graphql(`
  mutation AnswerCall($callId: ID!) {
    answerCall(callId: $callId) {
      ...CallFields
      join {
        ...CallJoinFields
      }
    }
  }
`);

export const DeclineCallMutation = graphql(`
  mutation DeclineCall($callId: ID!) {
    declineCall(callId: $callId) {
      ...CallFields
    }
  }
`);

/** CHA-112: cancel, decline or hang up, depending on the state. */
export const EndCallMutation = graphql(`
  mutation EndCall($callId: ID!) {
    endCall(callId: $callId) {
      ...CallFields
    }
  }
`);

/** A fresh join for a call this device did not start or answer (app restart, push tap). */
export const JoinCallMutation = graphql(`
  mutation JoinCall($callId: ID!) {
    joinCall(callId: $callId) {
      ...CallFields
      join {
        ...CallJoinFields
      }
    }
  }
`);

/** CHA-113: every 20 s while ongoing; false once the call is final. */
export const KeepCallAliveMutation = graphql(`
  mutation KeepCallAlive($callId: ID!) {
    keepCallAlive(callId: $callId)
  }
`);

/** CHA-118: my ringing or ongoing call, read on start, foreground and reconnect. */
export const ActiveCallQuery = graphql(`
  query ActiveCall {
    activeCall {
      ...CallFields
    }
  }
`);

/** CHA-118: my call events and switch changes. */
export const CallEventsSubscription = graphql(`
  subscription CallEvents {
    callEvents {
      type
      conversationId
      call {
        ...CallFields
      }
      videoCalls {
        ...VideoCallSettingsFields
      }
    }
  }
`);
