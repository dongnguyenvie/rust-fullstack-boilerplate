import { useCallback, useState } from 'react';
import { useClient, useQuery } from 'urql';
import { type VerificationPose } from '@repo/core';
import { fail, internalError, ok, readApiError, type Result } from '@/lib/graphql';
import { preparePhoto } from '@/features/photos';
import { CreateVerificationUploadDocument, MyVerificationDocument, StartVerificationDocument, SubmitVerificationDocument } from '@/graphql';
import { IMAGE_CONTENT_TYPE, type LocalImage } from '@/lib/image';
import { reportError } from '@/lib/observability';
import { uploadMedia } from '@/lib/upload';

export type VerificationStart = { id: string; pose: VerificationPose };

/** MOD-63: the member's verification state; refetched on demand. */
export function useMyVerification() {
  const [result, refetch] = useQuery({ query: MyVerificationDocument, requestPolicy: 'cache-and-network' });
  return {
    verification: result.data?.myVerification.verification ?? null,
    loading: result.fetching && !result.data,
    error: result.error && !result.data ? readApiError(result.error) : null,
    reload: useCallback(() => refetch({ requestPolicy: 'network-only' }), [refetch]),
  };
}

/** MOD-60..62: start (pose), then resize → upload URL → PUT → submit. */
export function useVerificationFlow() {
  const client = useClient();
  const [progress, setProgress] = useState(0);

  const start = useCallback(async (): Promise<Result<VerificationStart>> => {
    const { data, error } = await client.mutation(StartVerificationDocument, {}).toPromise();
    return data?.startVerification ? ok(data.startVerification.request) : fail(readApiError(error));
  }, [client]);

  const send = useCallback(
    async (requestId: string, image: LocalImage): Promise<Result> => {
      setProgress(0);
      let prepared: LocalImage;
      try {
        prepared = await preparePhoto(image); // JPEG, EXIF dropped.
      } catch (error) {
        reportError(error, 'verification.prepare');
        return fail(internalError());
      }
      return uploadMedia({
        file: { uri: prepared.uri, contentType: IMAGE_CONTENT_TYPE },
        create: async (sizeBytes) => {
          const { data, error } = await client
            .mutation(CreateVerificationUploadDocument, { input: { requestId, contentType: IMAGE_CONTENT_TYPE, sizeBytes } })
            .toPromise();
          return data ? ok(data.createVerificationUpload.upload) : fail(readApiError(error));
        },
        onProgress: setProgress,
        confirm: async () => {
          const { data, error } = await client.mutation(SubmitVerificationDocument, { input: { requestId } }).toPromise();
          return data ? ok() : fail(readApiError(error));
        },
      });
    },
    [client],
  );

  return { start, send, progress };
}
