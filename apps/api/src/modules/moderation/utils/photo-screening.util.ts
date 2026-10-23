import type { Logger } from '@nestjs/common';
import type { PhotoReviewStatus } from '@repo/core';

/** A screening or moderator decision on a photo review (MOD-4). */
export interface Outcome {
  status: PhotoReviewStatus.APPROVED | PhotoReviewStatus.NEEDS_REVIEW | PhotoReviewStatus.REJECTED;
  reason: string | null;
}

/** Runs a side step of the photo pipeline and logs its failure instead of throwing. */
export async function safely(logger: Logger, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    logger.error(`Photo screening step failed: ${(error as Error).message}`);
  }
}
