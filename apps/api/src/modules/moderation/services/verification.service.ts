import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DAY_MS, HOUR_MS } from '@repo/core';
import type { VerificationRequest } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { FilesService } from '@modules/files';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users';
import { VERIFICATION_RULES, VerificationStatus } from '../verification.constants';

/**
 * Selfie retention (MOD-67): the daily purge of decided selfies and stale
 * started requests, and the removal of selfies and requests on the account
 * purge. The member steps are `VerificationSubmissionService`, the moderator
 * queue `VerificationReviewService`, the decision and the automatic check
 * `VerificationDecisionService` (MOD-60..70).
 */
@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly files: FilesService,
  ) {}

  // ---- retention ---------------------------------------------------------

  /** MOD-67: daily 03:30. Deletes selfies 30 days after the decision and stale started requests. */
  async purgeSelfies(): Promise<void> {
    try {
      const now = Date.now();
      await this.prisma.verificationRequest.deleteMany({
        where: {
          status: VerificationStatus.STARTED,
          createdAt: { lt: new Date(now - VERIFICATION_RULES.startedTtlH * HOUR_MS) },
        },
      });
      const due = await this.prisma.verificationRequest.findMany({
        where: {
          status: { in: [VerificationStatus.APPROVED, VerificationStatus.REJECTED] },
          selfieDeletedAt: null,
          decidedAt: { lt: new Date(now - VERIFICATION_RULES.selfieRetentionDays * DAY_MS) },
        },
        take: 200,
      });
      for (const request of due) await this.deleteSelfie(request);
    } catch (error) {
      this.logger.error(`Selfie purge failed: ${(error as Error).message}`);
    }
  }

  /** MOD-67: the account purge removes selfies and requests. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      const requests = await this.prisma.verificationRequest.findMany({ where: { userId } });
      for (const request of requests) await this.deleteSelfie(request);
      await this.prisma.verificationRequest.deleteMany({ where: { userId } });
    } catch (error) {
      this.logger.error(`Verification purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  // ---- internals ---------------------------------------------------------

  private async deleteSelfie(request: VerificationRequest): Promise<void> {
    if (request.storageKey && request.bucket && !request.selfieDeletedAt) {
      await this.s3.deleteObject(request.storageKey, request.bucket);
      if (request.fileId) await this.files.release(request.fileId);
    }
    await this.prisma.verificationRequest.updateMany({
      where: { id: request.id, selfieDeletedAt: null },
      data: { selfieDeletedAt: new Date() },
    });
  }
}
