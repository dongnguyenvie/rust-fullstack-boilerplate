import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BanEntry, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import type { BanListChecker, BanListQuery } from '@modules/auth/services/ban-list.checker';
import { canonicalEmail } from '@modules/auth/utils/email.util';
import {
  canonicalPhone,
  hashIdentityValue,
  identityValues,
  providerSubject,
  type IdentityValueKind,
} from '@modules/users/utils/identity-value.util';
import { BanEntryKind } from '../moderation.constants';

const KIND: Record<IdentityValueKind, BanEntryKind> = {
  email: BanEntryKind.EMAIL,
  phone: BanEntryKind.PHONE,
  subject: BanEntryKind.PROVIDER_SUBJECT,
};

export interface BanValue {
  kind: BanEntryKind;
  valueHash: string;
}

/**
 * The ban list (ACC-70..73, MOD-20..24): `HMAC-SHA256(secret, value)` of the
 * canonical email, E.164 phone and `google:<sub>` / `apple:<sub>`. Auth binds
 * `BAN_LIST_CHECKER` to this class with `useClass`; it needs only global
 * providers, so auth never imports the moderation module. The value forms come
 * from `identityValues` (users), the same ones the under-18 block hashes (ACC-74).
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
  async findEntry({
    email,
    subject,
    phone,
  }: BanListQuery): Promise<Pick<BanEntry, 'id' | 'userId' | 'actionId' | 'reason'> | null> {
    const hashes: string[] = [];
    if (email) hashes.push(this.hash(canonicalEmail(email)));
    if (subject) hashes.push(this.hash(subject));
    if (phone) hashes.push(this.hash(canonicalPhone(phone)));
    if (!hashes.length) return null;
    return this.prisma.banEntry.findFirst({
      where: { valueHash: { in: hashes } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, userId: true, actionId: true, reason: true },
    });
  }

  /** Every identity value of a member (ACC-70, ACC-156): the account email, each identity email, phone and provider subject. */
  async valuesOf(userId: string, tx: Prisma.TransactionClient = this.prisma): Promise<BanValue[]> {
    const [user, identities] = await Promise.all([
      tx.user.findUnique({ where: { id: userId }, select: { email: true } }),
      tx.identity.findMany({
        where: { userId },
        select: { provider: true, providerUserId: true, email: true },
      }),
    ]);
    return identityValues([user?.email], identities).map(({ kind, value }) => ({
      kind: KIND[kind],
      valueHash: this.hash(value),
    }));
  }

  /** MOD-23: a raw value typed by an admin, hashed in the same form as a sign-in check. Never stored raw. */
  hashRaw(kind: BanEntryKind, raw: string): string {
    const value = raw.trim();
    if (kind === BanEntryKind.EMAIL) return this.hash(canonicalEmail(value));
    if (kind === BanEntryKind.PROVIDER_SUBJECT) {
      const at = value.indexOf(':');
      return this.hash(at > 0 ? providerSubject(value.slice(0, at), value.slice(at + 1)) : value);
    }
    return this.hash(canonicalPhone(value));
  }

  hash(value: string): string {
    return hashIdentityValue(this.secret(), value);
  }

  /** `secrets.banList`, the same key the underage block uses, so both lists hash alike. */
  private secret(): string {
    return this.config.getOrThrow<string>('secrets.banList');
  }
}
