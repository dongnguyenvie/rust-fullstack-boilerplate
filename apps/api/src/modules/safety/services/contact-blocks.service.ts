import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { createHash } from 'crypto';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { AuthProvider, SafetyErrorCode, ContactKind } from '@repo/core';
import { normalizeEmail } from '@modules/auth/utils/email.util';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { ContactBlockSummary, SyncContactBlocksInput } from '../dtos/safety.dto';
import { ContactBlockConfigOutput } from '../dtos/contact-block-config.output';
import { SafetyError } from '../safety.errors';
import { CONTACT_BLOCK_RULES } from '../safety.constants';

/**
 * Block contacts (SAF-47..57): stores the hashes a member uploaded, keeps an index of
 * every member's own phone / email hashes, and answers who is excluded for whom.
 * Raw contacts never reach the server (SAF-48).
 */
@Injectable()
export class ContactBlocksService {
  private readonly logger = new Logger(ContactBlocksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  blockConfig(): ContactBlockConfigOutput {
    return {
      pepper: this.pepper(),
      pepperVersion: CONTACT_BLOCK_RULES.pepperVersion,
      maxHashes: CONTACT_BLOCK_RULES.maxHashes,
    };
  }

  async summary(ownerId: string): Promise<ContactBlockSummary> {
    const agg = await this.prisma.contactBlock.aggregate({
      where: { ownerId },
      _count: { _all: true },
      _max: { createdAt: true },
    });
    const count = agg._count._all;
    return {
      count,
      syncedAt: count ? agg._max.createdAt : null,
      pepperVersion: count ? CONTACT_BLOCK_RULES.pepperVersion : null,
    };
  }

  /** SAF-48..51: replaces the whole set in one transaction. */
  async sync(ownerId: string, input: SyncContactBlocksInput): Promise<ContactBlockSummary> {
    if (input.pepperVersion !== CONTACT_BLOCK_RULES.pepperVersion)
      throw new SafetyError(SafetyErrorCode.PEPPER_OUTDATED);
    if (input.hashes.length > CONTACT_BLOCK_RULES.maxHashes)
      throw new SafetyError(SafetyErrorCode.INVALID_HASHES);
    const unique = new Map(input.hashes.map((h) => [`${h.kind}:${h.hash}`, h]));
    await this.prisma.$transaction([
      this.prisma.contactBlock.deleteMany({ where: { ownerId } }),
      this.prisma.contactBlock.createMany({
        data: [...unique.values()].map((h) => ({
          ownerId,
          kind: h.kind,
          hash: h.hash,
          pepperVersion: input.pepperVersion,
        })),
      }),
    ]);
    return this.summary(ownerId);
  }

  /** SAF-52 */
  async removeAll(ownerId: string): Promise<boolean> {
    await this.prisma.contactBlock.deleteMany({ where: { ownerId } });
    return true;
  }

  /** SAF-51: members the viewer must not see, and members who must not see the viewer. */
  async excludedUserIds(viewerId: string): Promise<string[]> {
    await this.refreshStale(CONTACT_BLOCK_RULES.indexBatch, viewerId);
    await this.refreshStale(CONTACT_BLOCK_RULES.indexBatch);
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT h.user_id AS id
      FROM contact_blocks b
      JOIN contact_identity_hashes h ON h.kind = b.kind AND h.hash = b.hash AND h.pepper_version = b.pepper_version
      WHERE b.owner_id = ${viewerId}::uuid AND h.user_id <> ${viewerId}::uuid
      UNION
      SELECT b.owner_id AS id
      FROM contact_identity_hashes h
      JOIN contact_blocks b ON h.kind = b.kind AND h.hash = b.hash AND h.pepper_version = b.pepper_version
      WHERE h.user_id = ${viewerId}::uuid AND b.owner_id <> ${viewerId}::uuid`;
    return rows.map((r) => r.id);
  }

  /** SAF-54: (re)hash the identities of members that are new or changed since they were indexed. */
  async refreshStale(limit: number, onlyUserId?: string): Promise<void> {
    const version = CONTACT_BLOCK_RULES.pepperVersion;
    const only = onlyUserId ? Prisma.sql`AND u.id = ${onlyUserId}::uuid` : Prisma.empty;
    const stale = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT u.id FROM users u
      LEFT JOIN contact_index_states s ON s.user_id = u.id
      WHERE u.purged_at IS NULL ${only}
        AND (s.user_id IS NULL OR s.pepper_version <> ${version}
          OR s.indexed_at < GREATEST(u.updated_at, COALESCE((SELECT max(GREATEST(i.created_at, i.updated_at)) FROM identities i WHERE i.user_id = u.id), u.updated_at)))
      LIMIT ${limit}`;
    for (const { id } of stale) await this.indexUser(id, version);
  }

  private async indexUser(userId: string, version: string): Promise<void> {
    const [user, identities] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
      this.prisma.identity.findMany({
        where: { userId },
        select: { provider: true, providerUserId: true, email: true },
      }),
    ]);
    const values = new Set<string>();
    const addEmail = (raw: string | null | undefined) => {
      if (raw && raw.includes('@') && !raw.endsWith('.invalid'))
        values.add(`${ContactKind.EMAIL}:${normalizeEmail(raw)}`);
    };
    addEmail(user?.email);
    for (const identity of identities) {
      addEmail(identity.email);
      if (identity.provider === AuthProvider.PHONE)
        values.add(`${ContactKind.PHONE}:${identity.providerUserId}`);
    }
    const data = [...values].map((entry) => {
      const kind = entry.slice(0, entry.indexOf(':'));
      return { userId, kind, hash: this.hash(kind, entry.slice(kind.length + 1)), pepperVersion: version };
    });
    await this.prisma.$transaction([
      this.prisma.contactIdentityHash.deleteMany({ where: { userId } }),
      this.prisma.contactIdentityHash.createMany({ data, skipDuplicates: true }),
      this.prisma.contactIndexState.upsert({
        where: { userId },
        create: { userId, pepperVersion: version },
        update: { pepperVersion: version, indexedAt: new Date() },
      }),
    ]);
  }

  /** SAF-49: the same function the device runs. */
  hash(kind: string, value: string): string {
    return createHash('sha256').update(`${this.pepper()}:${kind}:${value}`).digest('hex');
  }

  private pepper(): string {
    return this.config.getOrThrow<string>('secrets.contactBlockPepper');
  }

  /** SAF-52 / ACC-61 */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.$transaction([
        this.prisma.contactBlock.deleteMany({ where: { ownerId: userId } }),
        this.prisma.contactIdentityHash.deleteMany({ where: { userId } }),
        this.prisma.contactIndexState.deleteMany({ where: { userId } }),
      ]);
    } catch (error) {
      this.logger.error(`Contact block purge for ${userId} failed: ${(error as Error).message}`);
    }
  }
}
