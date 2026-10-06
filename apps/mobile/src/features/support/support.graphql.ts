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

/** APP-20b: private presigned PUT for a support screenshot (`SUPPORT_SCREENSHOT`). */
export const CreateSupportScreenshotUploadMutation = graphql(`
  mutation CreateSupportScreenshotUpload($input: CreatePresignedUploadInput!) {
    createSupportScreenshotUpload(input: $input) {
      data {
        uploadUrl
        file {
          id
        }
      }
    }
  }
`);

export const ConfirmSupportScreenshotMutation = graphql(`
  mutation ConfirmSupportScreenshot($input: FileIdInput!) {
    confirmSupportScreenshotUpload(input: $input) {
      data {
        id
        status
      }
    }
  }
`);
