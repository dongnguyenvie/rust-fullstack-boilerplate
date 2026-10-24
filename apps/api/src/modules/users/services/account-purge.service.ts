import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MemberStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { USER_EVENTS, type UserLifecycleEvent } from '../users.events';
import { AccountDeletionService } from './account-deletion.service';
import { DataExportService } from './data-export.service';

/**
 * ACC-61: 30 days after deletion, removes the member's data for good.
 *
 * Deleted here: photos and the profile video (rows and storage objects, and every other file the
 * member uploaded), identities, sessions, consent rows, and the onboarding
 * fields. The user row itself stays as an anonymised tombstone so reports,
 * ban-list entries, underage blocks and audit entries keep their reference.
 * Modules that own other member data (swipes, push tokens, messages) listen to
 * `user.purged` and delete or anonymise theirs.
 *
 * Idempotent: a retry after a partial run finishes the remaining steps. Run by the
 * `users.purge-account` job (`@jobs/processors/users`).
 */
@Injectable()
export class AccountPurgeService {
  private readonly logger = new Logger(AccountPurgeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly deletion: AccountDeletionService,
    private readonly events: EventEmitter2,
    private readonly dataExport: DataExportService,
  ) {}

  async run(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, purgeAfter: true, purgedAt: true },
    });
    // Restored, already purged, or never deleted: nothing to do.
    if (!user || user.status !== MemberStatus.DELETED || user.purgedAt || !user.purgeAfter) return;
    if (user.purgeAfter.getTime() > Date.now()) {
      // Ran early (deleted, restored and deleted again): wait for the current date.
      await this.deletion.schedulePurge(userId, user.purgeAfter);
      return;
    }

    await this.dataExport.deleteAllFor(userId);

    // Storage first: once the rows are gone nothing points at the objects any more.
    const files = await this.prisma.file.findMany({
      where: { ownerUserId: userId },
      select: { id: true, storageKey: true, bucket: true },
    });
    for (const file of files) {
      await this.s3.deleteObject(file.storageKey, file.bucket);
    }
    // Derived blurred copies hold no File row; their keys come from the member's photo ids.
    const photos = await this.prisma.photo.findMany({ where: { userId }, select: { id: true } });
    for (const photo of photos) {
      await this.s3.deleteObject(storageKeys.blur(userId, photo.id));
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.photo.deleteMany({ where: { userId } });
      await tx.profileVideo.deleteMany({ where: { userId } });
      await tx.file.deleteMany({ where: { ownerUserId: userId } });
      await tx.session.deleteMany({ where: { userId } });
      await tx.identity.deleteMany({ where: { userId } });
      await tx.consent.deleteMany({ where: { userId } });
      await tx.user.update({
        where: { id: userId },
        data: {
          email: `deleted+${userId}@purged.invalid`,
          phone: null,
          name: null,
          firstName: null,
          birthday: null,
          birthdayConfirmedAt: null,
          gender: null,
          interestedIn: [],
          lat: null,
          lng: null,
          locationUpdatedAt: null,
          deletionReason: null,
          purgedAt: new Date(),
        },
      });
    });

    this.events.emit(USER_EVENTS.purged, { userId } satisfies UserLifecycleEvent);
    this.logger.log(`account_purged userId=${userId} files=${files.length}`);
  }
}
