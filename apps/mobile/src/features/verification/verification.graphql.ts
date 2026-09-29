import { graphql } from '@/graphql';

export const MyVerificationQuery = graphql(`
  query MyVerification {
    myVerification {
      status
      badge
      verifiedAt
      reason
      attemptsLeft
    }
  }
`);

export const StartVerificationMutation = graphql(`
  mutation StartVerification {
    startVerification {
      id
      pose
    }
  }
`);

export const CreateVerificationUploadMutation = graphql(`
  mutation CreateVerificationUpload($input: CreateVerificationUploadInput!) {
    createVerificationUpload(input: $input) {
      uploadId
      uploadUrl
    }
  }
`);

export const SubmitVerificationMutation = graphql(`
  mutation SubmitVerification($requestId: ID!) {
    submitVerification(requestId: $requestId) {
      status
      badge
      verifiedAt
      reason
      attemptsLeft
    }
  }
`);
