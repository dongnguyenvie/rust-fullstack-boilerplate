import { ConfirmSupportScreenshotUploadDocument, CreateSupportScreenshotUploadDocument, SubmitSupportRequestDocument, type SubmitSupportRequestInput } from '~/graphql';
import { deviceHeaders } from '~/core/session/device';
import { getAccessToken } from '~/core/session/session';
import { publicQuery } from '~/modules/marketing/public-api';
import { putWithProgress } from '~/modules/photos/put-with-progress';

/**
 * A signed-in request is linked to the member by the bearer token; signed
 * out, the API needs the email (APP-16, APP-17).
 */
export async function supportRequestHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  const headers: Record<string, string> = { ...deviceHeaders() };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** APP-20b: presign, PUT and confirm the screenshot; the id goes on the request. Throws on failure. */
export async function uploadSupportScreenshot(file: File, headers: Record<string, string>): Promise<string> {
  const created = await publicQuery(
    CreateSupportScreenshotUploadDocument,
    {
      input: {
        filename: file.name || 'screenshot',
        contentType: file.type,
        fileSize: file.size,
      },
    },
    headers,
  );
  const { uploadUrl, file: stored } = created.createSupportScreenshotUpload.upload;
  await putWithProgress(uploadUrl, file, file.type, () => undefined);
  await publicQuery(ConfirmSupportScreenshotUploadDocument, { input: { id: stored.id } }, headers);
  return stored.id;
}

/** APP-15..17: `submitSupportRequest`. Throws on failure. */
export async function submitSupportRequest(input: SubmitSupportRequestInput, headers: Record<string, string>) {
  await publicQuery(SubmitSupportRequestDocument, { input }, headers);
}
