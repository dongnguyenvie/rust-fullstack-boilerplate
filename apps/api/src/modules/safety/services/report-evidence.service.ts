import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { SAFETY_RULES } from '../safety.constants';

/** An object referenced by evidence; `key` is the evidence copy when `copied`, else the original. */
interface EvidenceObject {
  key: string;
  bucket: string;
  copied: boolean;
}

export interface ProfileSnapshot {
  firstName: string | null;
  bio: string | null;
  jobTitle: string | null;
  company: string | null;
  school: string | null;
  photos: (EvidenceObject & { photoId: string; position: number; moderationStatus: string })[];
}

export interface ChatSnapshot {
  conversationId: string;
  /** SAF-13: the conversation was already purged; the report is filed without messages. */
  purged: boolean;
  messages: {
    id: string;
    senderId: string;
    kind: string;
    text: string | null;
    createdAt: string;
    photoStatus: string | null;
    photo: EvidenceObject | null;
    /** CHA-73. */
    gifUrl?: string | null;
    /** CHA-82: the audio is copied like a photo. */
    voice?: EvidenceObject | null;
    voiceDurationMs?: number | null;
    /** CHA-93: unsent messages keep their content in evidence. */
    unsentAt?: string | null;
  }[];
}

export interface EvidenceSnapshot {
  profileSnapshot: ProfileSnapshot | null;
  chatSnapshot: ChatSnapshot | null;
}

/**
 * SAF-12, SAF-13: what a report keeps. Taken before the report blocks the pair
 * so nothing is closed yet; photos are copied under `evidence/` so a photo
 * deletion, the 180-day chat purge or the account purge cannot remove them.
 * A failed copy keeps the original key and says so (`copied: false`).
 */
@Injectable()
export class ReportEvidenceService {
  private readonly logger = new Logger(ReportEvidenceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
  ) {}

  async snapshot(reportedId: string, conversationId: string | null): Promise<EvidenceSnapshot> {
    const folder = storageKeys.evidenceFolder(randomUUID());
    const [profileSnapshot, chatSnapshot] = await Promise.all([
      this.profile(reportedId, folder),
      conversationId ? this.chat(conversationId, folder) : null,
    ]);
    return { profileSnapshot, chatSnapshot };
  }

  toCreateData(reportId: string, snapshot: EvidenceSnapshot): Prisma.ReportSnapshotUncheckedCreateInput {
    return {
      reportId,
      profileSnapshot: (snapshot.profileSnapshot ?? undefined) as Prisma.InputJsonValue | undefined,
      chatSnapshot: (snapshot.chatSnapshot ?? undefined) as Prisma.InputJsonValue | undefined,
    };
  }

  private async profile(userId: string, folder: string): Promise<ProfileSnapshot | null> {
    const [user, profile, photos] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true } }),
      this.prisma.profile.findUnique({ where: { userId } }),
      this.prisma.photo.findMany({ where: { userId, deletedAt: null }, orderBy: { position: 'asc' } }),
    ]);
    if (!user) return null;
    return {
      firstName: user.firstName,
      bio: profile?.bio ?? null,
      jobTitle: profile?.jobTitle ?? null,
      company: profile?.company ?? null,
      school: profile?.school ?? null,
      photos: await Promise.all(
        photos.map(async (p) => ({
          photoId: p.id,
          position: p.position,
          moderationStatus: p.moderationStatus,
          ...(await this.keep(p.storageKey, p.bucket, `${folder}/profile/${p.id}`)),
        })),
      ),
    };
  }

  /** The last 50 messages, both sides, oldest first (SAF-12). Deleted messages are included for moderators. */
  private async chat(conversationId: string, folder: string): Promise<ChatSnapshot> {
    const rows = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { id: 'desc' },
      take: SAFETY_RULES.evidenceMessages,
    });
    const exists =
      rows.length > 0 || (await this.prisma.conversation.count({ where: { id: conversationId } })) > 0;
    const messages = await Promise.all(
      rows.reverse().map(async (m) => ({
        id: m.id,
        senderId: m.senderId,
        kind: m.kind,
        text: m.text,
        createdAt: m.createdAt.toISOString(),
        photoStatus: m.photoStatus,
        photo:
          m.photoKey && m.photoBucket
            ? await this.keep(m.photoKey, m.photoBucket, `${folder}/chat/${m.id}`)
            : null,
        gifUrl: m.gifUrl,
        voice:
          m.voiceKey && m.voiceBucket
            ? await this.keep(m.voiceKey, m.voiceBucket, `${folder}/chat/${m.id}-voice`)
            : null,
        voiceDurationMs: m.voiceDurationMs,
        unsentAt: m.unsentAt?.toISOString() ?? null,
      })),
    );
    return { conversationId, purged: !exists, messages };
  }

  private async keep(key: string, bucket: string, destKey: string): Promise<EvidenceObject> {
    try {
      await this.s3.copyObject(key, bucket, destKey, bucket);
      return { key: destKey, bucket, copied: true };
    } catch (error) {
      this.logger.warn(`Evidence copy of ${key} failed: ${(error as Error).message}`);
      return { key, bucket, copied: false };
    }
  }
}
