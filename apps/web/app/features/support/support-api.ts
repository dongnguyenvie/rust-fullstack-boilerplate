import {
  ConfirmSupportScreenshotUploadDocument,
  CreateSupportScreenshotUploadDocument,
  SubmitSupportRequestDocument,
  type SubmitSupportRequestInput,
} from '~/graphql';
import { apiRequest } from '~/core/graphql/api-request';
import { apiFailure, WebErrorCode, type ActionResult, type ApiFailure } from '~/core/graphql/graphql-errors';
import { deviceHeaders } from '~/core/session/device';
import { getAccessToken } from '~/core/session/session';
import { putWithProgress } from '~/features/photos/put-with-progress';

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

/** APP-20b: presign, PUT and confirm the screenshot; the id goes on the request. A failed PUT reads as `NETWORK`. */
export async function uploadSupportScreenshot(
  file: File,
  headers: Record<string, string>,
): Promise<ActionResult<string>> {
  const created = await apiRequest(
    CreateSupportScreenshotUploadDocument,
    { input: { filename: file.name || 'screenshot', contentType: file.type, fileSize: file.size } },
    headers,
  );
  if (created.failure) return created;
  const { uploadUrl, file: stored } = created.data.createSupportScreenshotUpload.upload;
  try {
    await putWithProgress(uploadUrl, file, file.type, () => undefined);
  } catch {
    // The storage PUT has no API code: it failed in transit.
    return { data: null, failure: apiFailure(WebErrorCode.NETWORK) };
  }
  const confirmed = await apiRequest(
    ConfirmSupportScreenshotUploadDocument,
    { input: { id: stored.id } },
    headers,
  );
  return confirmed.failure ? confirmed : { data: stored.id, failure: null };
}

/** APP-15..17: `submitSupportRequest`. */
export async function submitSupportRequest(
  input: SubmitSupportRequestInput,
  headers: Record<string, string>,
): Promise<ApiFailure | null> {
  return (await apiRequest(SubmitSupportRequestDocument, { input }, headers)).failure;
}
