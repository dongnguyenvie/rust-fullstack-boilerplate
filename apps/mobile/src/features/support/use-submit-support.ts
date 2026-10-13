import { SUPPORT_SCREENSHOT_MAX_BYTES } from '@repo/core';
import { useState } from 'react';
import { useClient, useMutation } from 'urql';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import { getClientInfo } from '@/features/session';
import { ConfirmSupportScreenshotUploadDocument, CreateSupportScreenshotUploadDocument, SubmitSupportRequestDocument } from '@/graphql';
import type { SupportCategory } from '@/graphql';
import { IMAGE_CONTENT_TYPE } from '@/lib/image';
import { uploadMedia } from '@/lib/upload';

/** APP-17: sends the ticket with app version, platform and locale; the API adds the member when signed in. */
export function useSubmitSupport() {
  const client = useClient();
  const [{ fetching }, run] = useMutation(SubmitSupportRequestDocument);
  const [uploading, setUploading] = useState(false);

  /** APP-20b: presign, PUT and confirm a `SUPPORT_SCREENSHOT`; resolves with the file id. */
  function uploadScreenshot(uri: string): Promise<Result<string>> {
    return uploadMedia({
      file: { uri, contentType: IMAGE_CONTENT_TYPE, maxBytes: SUPPORT_SCREENSHOT_MAX_BYTES, tooLargeCode: 'SCREENSHOT_TOO_LARGE' },
      create: async (fileSize) => {
        const { data, error } = await client
          .mutation(CreateSupportScreenshotUploadDocument, { input: { filename: 'screenshot.jpg', contentType: IMAGE_CONTENT_TYPE, fileSize } })
          .toPromise();
        return data ? ok(data.createSupportScreenshotUpload.upload) : fail(readApiError(error));
      },
      confirm: async ({ file }) => {
        const { data, error } = await client.mutation(ConfirmSupportScreenshotUploadDocument, { input: { id: file.id } }).toPromise();
        return data ? ok(file.id) : fail(readApiError(error));
      },
    });
  }

  async function submit(input: {
    category: SupportCategory;
    message: string;
    email: string | null;
    locale: string;
    screenshotUri?: string | null;
  }): Promise<Result> {
    const { appVersion, platform } = getClientInfo();
    let attachmentFileId: string | null = null;
    if (input.screenshotUri) {
      setUploading(true);
      const uploaded = await uploadScreenshot(input.screenshotUri).finally(() => setUploading(false));
      if (!uploaded.ok) return uploaded;
      attachmentFileId = uploaded.value;
    }
    const { data, error } = await run({
      input: {
        category: input.category,
        message: input.message,
        email: input.email,
        locale: input.locale,
        appVersion,
        platform,
        attachmentFileId,
      },
    });
    if (!data?.submitSupportRequest) return fail(readApiError(error));
    return ok();
  }
  return { submit, fetching: fetching || uploading };
}
