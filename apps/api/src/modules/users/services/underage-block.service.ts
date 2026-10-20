import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DAY_MS } from '@repo/core';
import type { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { UNDERAGE_BLOCK_DAYS } from '../users.constants';
import { hashIdentityValue, identityValues, type IdentityRow } from '../utils/identity-value.util';

/**
 * P1.2 / ACC-74: identity values that failed the 18+ check, as
 * `HMAC-SHA256(serverSecret, value)` with the ban-list value forms (`identityValues`,
 * ACC-70 / ACC-156): canonical email, E.164 phone, `<provider>:<sub>`. A blocked value cannot
 * confirm a birthday (finish onboarding) for 365 days.
 */
@Injectable()
export class UnderageBlockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async block(identities: IdentityRow[], tx: Prisma.TransactionClient = this.prisma): Promise<void> {
    const expiresAt = new Date(Date.now() + UNDERAGE_BLOCK_DAYS * DAY_MS);
    for (const valueHash of this.hashes(identities)) {
      await tx.underageBlock.upsert({
        where: { valueHash },
        create: { valueHash, expiresAt },
        update: { expiresAt },
      });
    }
  }

  async isBlocked(identities: IdentityRow[]): Promise<boolean> {
    const hashes = this.hashes(identities);
    if (!hashes.length) return false;
    const hit = await this.prisma.underageBlock.findFirst({
      where: { valueHash: { in: hashes }, expiresAt: { gt: new Date() } },
      select: { valueHash: true },
    });
    return !!hit;
  }

  private hashes(identities: IdentityRow[]): string[] {
    return identityValues([], identities).map(({ value }) => hashIdentityValue(this.secret(), value));
  }

  /** `secrets.banList`, the same key the ban list uses, so both lists hash alike. */
  private secret(): string {
    return this.config.getOrThrow<string>('secrets.banList');
  }
}
