import { graphql } from '@/graphql';

/** SAF-1..7: idempotent; also ends the pair's match. */
export const BlockUserMutation = graphql(`
  mutation BlockUser($userId: ID!) {
    blockUser(userId: $userId)
  }
`);

/** SAF-9..17: also blocks; the API snapshots evidence from `context` and `conversationId`. */
export const ReportUserMutation = graphql(`
  mutation ReportUser($input: ReportUserInput!) {
    reportUser(input: $input)
  }
`);

/** SAF-13: people I was matched with in the last 180 days, newest end first. */
export const ReportableContactsQuery = graphql(`
  query ReportableContacts {
    reportableContacts {
      userId
      matchId
      firstName
      matchedAt
      endedAt
      photo {
        id
        url
      }
    }
  }
`);
