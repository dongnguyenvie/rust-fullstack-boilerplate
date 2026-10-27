import { SUPPORT_SCREENSHOT_MAX_BYTES, type SupportCategory } from '@repo/core';
import { useClient } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { getClientInfo } from '@/core/session';
import {
  ConfirmSupportScreenshotUploadDocument,
  CreateSupportScreenshotUploadDocument,
  SubmitSupportRequestDocument,
} from '@/graphql';
import { IMAGE_CONTENT_TYPE } from '@/shared/utils/image';
import { uploadMedia } from '@/core/upload';

/** APP-17: sends the ticket with app version, platform and locale; the API adds the member when signed in. */
export function useSubmitSupport() {
  const client = useClient();
  const { pending, track } = usePending();

  /** APP-20b: presign, PUT and confirm a `SUPPORT_SCREENSHOT`; resolves with the file id. */
  function uploadScreenshot(uri: string): Promise<Result<string>> {
    return uploadMedia({
      file: {
        uri,
        contentType: IMAGE_CONTENT_TYPE,
        maxBytes: SUPPORT_SCREENSHOT_MAX_BYTES,
        tooLargeCode: 'SCREENSHOT_TOO_LARGE',
      },
      create: async (fileSize) => {
        const { data, error } = await client
          .mutation(CreateSupportScreenshotUploadDocument, {
            input: { filename: 'screenshot.jpg', contentType: IMAGE_CONTENT_TYPE, fileSize },
          })
          .toPromise();
        return data ? ok(data.createSupportScreenshotUpload.upload) : fail(readApiError(error));
      },
      confirm: async ({ file }) => {
        const { data, error } = await client
          .mutation(ConfirmSupportScreenshotUploadDocument, { input: { id: file.id } })
          .toPromise();
        return data ? ok(file.id) : fail(readApiError(error));
      },
    });
  }

  const submit = (input: {
    category: SupportCategory;
    message: string;
    email: string | null;
    locale: string;
    screenshotUri?: string | null;
  }): Promise<Result> =>
    track(async () => {
      const { appVersion, platform } = getClientInfo();
      let attachmentFileId: string | null = null;
      if (input.screenshotUri) {
        const uploaded = await uploadScreenshot(input.screenshotUri);
        if (!uploaded.ok) return uploaded;
        attachmentFileId = uploaded.value;
      }
      const { data, error } = await client
        .mutation(SubmitSupportRequestDocument, {
          input: {
            category: input.category,
            message: input.message,
            email: input.email,
            locale: input.locale,
            appVersion,
            platform,
            attachmentFileId,
          },
        })
        .toPromise();
      if (!data?.submitSupportRequest) return fail(readApiError(error));
      return ok();
    });
  return { submit, pending };
}
