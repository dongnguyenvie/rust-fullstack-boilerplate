import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { AuthProvider, DAY_MS } from '@repo/core';
import type { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { canonicalEmail } from '@modules/auth/utils/email.util';
import { UNDERAGE_BLOCK_DAYS } from '../users.constants';

interface IdentityValue {
  provider: string;
  providerUserId: string;
  email: string | null;
}

/**
 * P1.2 / ACC-74: identity values that failed the 18+ check, as
 * `HMAC-SHA256(serverSecret, value)` with the ban-list value forms (ACC-70):
 * canonical email, `google:<sub>`, `apple:<sub>`. A blocked value cannot
 * confirm a birthday (finish onboarding) for 365 days.
 */
@Injectable()
export class UnderageBlockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async block(identities: IdentityValue[], tx: Prisma.TransactionClient = this.prisma): Promise<void> {
    const expiresAt = new Date(Date.now() + UNDERAGE_BLOCK_DAYS * DAY_MS);
    for (const valueHash of this.hashes(identities)) {
      await tx.underageBlock.upsert({
        where: { valueHash },
        create: { valueHash, expiresAt },
        update: { expiresAt },
      });
    }
  }

  async isBlocked(identities: IdentityValue[]): Promise<boolean> {
    const hashes = this.hashes(identities);
    if (!hashes.length) return false;
    const hit = await this.prisma.underageBlock.findFirst({
      where: { valueHash: { in: hashes }, expiresAt: { gt: new Date() } },
      select: { valueHash: true },
    });
    return !!hit;
  }

  private hashes(identities: IdentityValue[]): string[] {
    const values = new Set<string>();
    for (const identity of identities) {
      if (identity.email) values.add(canonicalEmail(identity.email));
      if (identity.provider !== AuthProvider.EMAIL) {
        values.add(`${identity.provider.toLowerCase()}:${identity.providerUserId}`);
      }
    }
    return [...values].map((value) => createHmac('sha256', this.secret()).update(value).digest('hex'));
  }

  /** `secrets.banList`, the same key the ban list uses, so both lists hash alike. */
  private secret(): string {
    return this.config.getOrThrow<string>('secrets.banList');
  }
}
