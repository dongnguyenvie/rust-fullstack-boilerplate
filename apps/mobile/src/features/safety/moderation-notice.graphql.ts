import { graphql } from '@/graphql';

/** MOD-33: unacknowledged warnings, oldest first; no reason or note. */
export const MyModerationNoticesQuery = graphql(`
  query MyModerationNotices {
    myModerationNotices {
      id
      type
      createdAt
    }
  }
`);

/** MOD-33: the "I understand"; idempotent. */
export const AcknowledgeModerationNoticeMutation = graphql(`
  mutation AcknowledgeModerationNotice($id: ID!) {
    acknowledgeModerationNotice(id: $id)
  }
`);
