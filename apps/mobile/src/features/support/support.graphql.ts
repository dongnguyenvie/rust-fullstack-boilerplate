import { graphql } from '@/graphql';

export const SubmitSupportRequestMutation = graphql(`
  mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {
    submitSupportRequest(input: $input) {
      id
      category
      createdAt
    }
  }
`);
