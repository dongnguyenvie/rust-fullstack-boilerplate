import { useCallback, useState } from 'react';
import { useClient, useQuery } from 'urql';
import { readAuthError } from '@/features/auth';
import { preparePhoto, putWithProgress, readFile, type LocalImage } from '@/features/photos';
import type { VerificationPose } from '@/graphql/graphql';
import {
  CreateVerificationUploadMutation,
  MyVerificationQuery,
  StartVerificationMutation,
  SubmitVerificationMutation,
} from './verification.graphql';

const CONTENT_TYPE = 'image/jpeg';

export type VerificationStart = { id: string; pose: VerificationPose };

/** `{ code }` is an API error (`verification.errors.<code>`) or `UNKNOWN`. */
export type VerificationResult<T> = { ok: true; value: T } | { ok: false; code: string };

/** MOD-63: the member's verification state; refetched on demand. */
export function useMyVerification() {
  const [result, refetch] = useQuery({ query: MyVerificationQuery, requestPolicy: 'cache-and-network' });
  return {
    verification: result.data?.myVerification ?? null,
    loading: result.fetching && !result.data,
    error: !!result.error && !result.data,
    refetch: useCallback(() => refetch({ requestPolicy: 'network-only' }), [refetch]),
  };
}

/** MOD-60..62: start (pose), then resize → upload URL → PUT → submit. */
export function useVerificationFlow() {
  const client = useClient();
  const [progress, setProgress] = useState(0);

  const start = useCallback(async (): Promise<VerificationResult<VerificationStart>> => {
    const { data, error } = await client.mutation(StartVerificationMutation, {}).toPromise();
    if (data?.startVerification) return { ok: true, value: data.startVerification };
    return { ok: false, code: error ? readAuthError(error).code : 'UNKNOWN' };
  }, [client]);

  const send = useCallback(
    async (requestId: string, image: LocalImage): Promise<VerificationResult<true>> => {
      try {
        setProgress(0);
        const prepared = await preparePhoto(image); // JPEG, EXIF dropped.
        const blob = await readFile(prepared.uri);
        const created = await client
          .mutation(CreateVerificationUploadMutation, { input: { requestId, contentType: CONTENT_TYPE, sizeBytes: blob.size } })
          .toPromise();
        if (!created.data) return { ok: false, code: created.error ? readAuthError(created.error).code : 'UNKNOWN' };
        await putWithProgress(created.data.createVerificationUpload.uploadUrl, blob, CONTENT_TYPE, setProgress);
        const submitted = await client.mutation(SubmitVerificationMutation, { requestId }).toPromise();
        if (!submitted.data) return { ok: false, code: submitted.error ? readAuthError(submitted.error).code : 'UNKNOWN' };
        return { ok: true, value: true };
      } catch {
        return { ok: false, code: 'NETWORK' };
      }
    },
    [client],
  );

  return { start, send, progress };
}
