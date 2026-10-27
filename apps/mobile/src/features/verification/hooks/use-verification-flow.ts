import { useCallback, useState } from 'react';
import { useClient } from 'urql';
import { type VerificationPose } from '@repo/core';
import { fail, internalError, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { preparePhoto } from '@/features/photos';
import {
  CreateVerificationUploadDocument,
  StartVerificationDocument,
  SubmitVerificationDocument,
} from '@/graphql';
import { IMAGE_CONTENT_TYPE, type LocalImage } from '@/shared/utils/image';
import { reportError } from '@/core/observability';
import { uploadMedia } from '@/core/upload';

export type VerificationStart = { id: string; pose: VerificationPose };

/** MOD-60..62: start (pose), then resize → upload URL → PUT → submit. */
export function useVerificationFlow() {
  const client = useClient();
  const [progress, setProgress] = useState(0);
  const { pending, track } = usePending();

  const start = useCallback(
    (): Promise<Result<VerificationStart>> =>
      track(async () => {
        const { data, error } = await client.mutation(StartVerificationDocument, {}).toPromise();
        return data?.startVerification ? ok(data.startVerification.request) : fail(readApiError(error));
      }),
    [client, track],
  );

  const send = useCallback(
    (requestId: string, image: LocalImage): Promise<Result> =>
      track(async () => {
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
              .mutation(CreateVerificationUploadDocument, {
                input: { requestId, contentType: IMAGE_CONTENT_TYPE, sizeBytes },
              })
              .toPromise();
            return data ? ok(data.createVerificationUpload.upload) : fail(readApiError(error));
          },
          onProgress: setProgress,
          confirm: async () => {
            const { data, error } = await client
              .mutation(SubmitVerificationDocument, { input: { requestId } })
              .toPromise();
            return data ? ok() : fail(readApiError(error));
          },
        });
      }),
    [client, track],
  );

  return { start, send, progress, pending };
}
