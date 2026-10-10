import { useState } from 'react';
import { useClient, useMutation } from 'urql';
import { FileFeatureType } from '@repo/core';
import { fail, ok, readApiError, type ApiError, type Result } from '@/lib/graphql';
import { putWithProgress, readFile } from '@/features/photos';
import { getClientInfo } from '@/features/session';
import { ConfirmSupportScreenshotDocument, CreateSupportScreenshotUploadDocument, SubmitSupportRequestDocument } from '@/graphql';
import type { SupportCategory } from '@/graphql';
import { SCREENSHOT_CONTENT_TYPE, SCREENSHOT_MAX_BYTES } from './screenshot';

/** APP-17: sends the ticket with app version, platform and locale; the API adds the member when signed in. */
export function useSubmitSupport() {
  const client = useClient();
  const [{ fetching }, run] = useMutation(SubmitSupportRequestDocument);
  const [uploading, setUploading] = useState(false);

  /** APP-20b: presign, PUT and confirm a `SUPPORT_SCREENSHOT`; resolves with the file id. */
  async function uploadScreenshot(uri: string): Promise<{ id: string } | { error: ApiError }> {
    const blob = await readFile(uri);
    if (blob.size > SCREENSHOT_MAX_BYTES) return { error: { code: 'SCREENSHOT_TOO_LARGE' } };
    const created = await client
      .mutation(CreateSupportScreenshotUploadDocument, {
        input: { filename: 'screenshot.jpg', contentType: SCREENSHOT_CONTENT_TYPE, fileSize: blob.size, featureType: FileFeatureType.SUPPORT_SCREENSHOT },
      })
      .toPromise();
    const upload = created.data?.createSupportScreenshotUpload.data;
    if (!upload) return { error: readApiError(created.error) };
    try {
      await putWithProgress(upload.uploadUrl, blob, SCREENSHOT_CONTENT_TYPE, () => undefined);
    } catch {
      return { error: { code: 'NETWORK' } };
    }
    const confirmed = await client.mutation(ConfirmSupportScreenshotDocument, { input: { id: upload.file.id } }).toPromise();
    if (!confirmed.data) return { error: readApiError(confirmed.error) };
    return { id: upload.file.id };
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
      if ('error' in uploaded) return fail(uploaded.error);
      attachmentFileId = uploaded.id;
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
