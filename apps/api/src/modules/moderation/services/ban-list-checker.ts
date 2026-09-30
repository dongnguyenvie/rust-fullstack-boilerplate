import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'crypto';
import { AuthProvider } from '@repo/core';
import type { BanEntry, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import type { BanListChecker, BanListQuery } from '@modules/auth/services/ban-list';
import { canonicalEmail } from '@modules/auth/utils/email.util';
import { BanEntryKind } from '../moderation.constants';

export interface BanValue {
  kind: BanEntryKind;
  valueHash: string;
}

/**
 * The ban list (ACC-70..73, MOD-20..24): `HMAC-SHA256(secret, value)` of the
 * canonical email, E.164 phone and `google:<sub>` / `apple:<sub>`. Auth binds
 * `BAN_LIST_CHECKER` to this class with `useClass`; it needs only global
 * providers, so auth never imports the moderation module.
 */
@Injectable()
export class ModerationBanListChecker implements BanListChecker {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async isBanned(query: BanListQuery): Promise<boolean> {
    return !!(await this.findEntry(query));
  }

  /** The listed row behind a hit, oldest first; the appeal offer (MOD-81) reads its member and action. */
  async findEntry({ email, subject, phone }: BanListQuery): Promise<Pick<BanEntry, 'id' | 'userId' | 'actionId' | 'reason'> | null> {
    const hashes: string[] = [];
    if (email) hashes.push(this.hash(canonicalEmail(email)));
    if (subject) hashes.push(this.hash(subject));
    if (phone) hashes.push(this.hash(phone));
    if (!hashes.length) return null;
    return this.prisma.banEntry.findFirst({
      where: { valueHash: { in: hashes } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, userId: true, actionId: true, reason: true },
    });
  }

  /** Every identity value of a member (ACC-70): the account email, each identity email and each provider subject. */
  async valuesOf(userId: string, tx: Prisma.TransactionClient = this.prisma): Promise<BanValue[]> {
    const [user, identities] = await Promise.all([
      tx.user.findUnique({ where: { id: userId }, select: { email: true } }),
      tx.identity.findMany({ where: { userId }, select: { provider: true, providerUserId: true, email: true } }),
    ]);
    const values = new Map<string, BanEntryKind>();
    const addEmail = (raw: string | null | undefined) => {
      // Purged and deleted accounts carry a tombstone address, not a real one.
      if (raw && raw.includes('@') && !raw.endsWith('.invalid')) values.set(canonicalEmail(raw), BanEntryKind.EMAIL);
    };
    addEmail(user?.email);
    for (const identity of identities) {
      addEmail(identity.email);
      if (identity.provider === AuthProvider.PHONE) {
        values.set(identity.providerUserId, BanEntryKind.PHONE);
      } else if (identity.provider !== AuthProvider.EMAIL) {
        values.set(`${identity.provider.toLowerCase()}:${identity.providerUserId}`, BanEntryKind.PROVIDER_SUBJECT);
      }
    }
    return [...values].map(([value, kind]) => ({ kind, valueHash: this.hash(value) }));
  }

  /** MOD-23: a raw value typed by an admin, hashed in the same form as a sign-in check. Never stored raw. */
  hashRaw(kind: BanEntryKind, raw: string): string {
    const value = raw.trim();
    if (kind === BanEntryKind.EMAIL) return this.hash(canonicalEmail(value));
    if (kind === BanEntryKind.PROVIDER_SUBJECT) {
      // `google:<sub>` / `apple:<sub>`: the provider prefix is lower-case, the subject kept as given.
      const at = value.indexOf(':');
      return this.hash(at > 0 ? `${value.slice(0, at).toLowerCase()}:${value.slice(at + 1)}` : value);
    }
    return this.hash(value.replace(/[^\d+]/g, ''));
  }

  hash(value: string): string {
    return createHmac('sha256', this.secret()).update(value).digest('hex');
  }

  /** `BAN_LIST_SECRET`, else the same key the underage block uses, so both lists hash alike. */
  private secret(): string {
    return (
      this.config.get<string>('BAN_LIST_SECRET') ||
      this.config.get<string>('memberAuth.otpSecret') ||
      createHash('sha256').update(this.config.get<string>('jwt.privateKey') ?? 'heart-flint-dev-otp').digest('hex')
    );
  }
}
