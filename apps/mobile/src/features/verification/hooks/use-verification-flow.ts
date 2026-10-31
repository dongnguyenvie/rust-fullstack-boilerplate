import { useCallback, useState } from 'react';
import { type VerificationPose } from '@repo/core';
import { attempt, fail, internalError, ok, usePending, type Result } from '@/core/api';
import {
  createVerificationUpload,
  startVerification,
  submitVerification,
} from '@/core/api/__generated__/moderation/moderation';
import { preparePhoto } from '@/features/photos';
import { IMAGE_CONTENT_TYPE, type LocalImage } from '@/shared/utils/image';
import { reportError } from '@/core/observability';
import { uploadMedia } from '@/core/upload';

export type VerificationStart = { id: string; pose: VerificationPose };

/** MOD-60..62: start (pose), then resize → upload URL → PUT → submit. */
export function useVerificationFlow() {
  const [progress, setProgress] = useState(0);
  const { pending, track } = usePending();

  const start = useCallback(
    (): Promise<Result<VerificationStart>> =>
      track(async () => {
        const result = await attempt(() => startVerification());
        if (!result.ok) return result;
        const { id, pose } = result.value.request;
        return ok({ id, pose: pose as VerificationPose });
      }),
    [track],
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
            const result = await attempt(() =>
              createVerificationUpload(requestId, { contentType: IMAGE_CONTENT_TYPE, sizeBytes }),
            );
            return result.ok ? ok(result.value.upload) : result;
          },
          onProgress: setProgress,
          confirm: async () => {
            const result = await attempt(() => submitVerification(requestId));
            return result.ok ? ok() : result;
          },
        });
      }),
    [track],
  );

  return { start, send, progress, pending };
}
