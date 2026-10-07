import { useCallback, useState } from 'react';
import { useClient, useQuery } from 'urql';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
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

  const start = useCallback(async (): Promise<Result<VerificationStart>> => {
    const { data, error } = await client.mutation(StartVerificationMutation, {}).toPromise();
    return data?.startVerification ? ok(data.startVerification) : fail(readApiError(error));
  }, [client]);

  const send = useCallback(
    async (requestId: string, image: LocalImage): Promise<Result> => {
      try {
        setProgress(0);
        const prepared = await preparePhoto(image); // JPEG, EXIF dropped.
        const blob = await readFile(prepared.uri);
        const created = await client
          .mutation(CreateVerificationUploadMutation, { input: { requestId, contentType: CONTENT_TYPE, sizeBytes: blob.size } })
          .toPromise();
        if (!created.data) return fail(readApiError(created.error));
        await putWithProgress(created.data.createVerificationUpload.uploadUrl, blob, CONTENT_TYPE, setProgress);
        const submitted = await client.mutation(SubmitVerificationMutation, { requestId }).toPromise();
        if (!submitted.data) return fail(readApiError(submitted.error));
        return ok();
      } catch {
        return fail({ code: 'NETWORK' });
      }
    },
    [client],
  );

  return { start, send, progress };
}
