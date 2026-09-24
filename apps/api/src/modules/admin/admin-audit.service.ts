import { AdminAuditEntity } from './admin-audit-vocabulary';
import type { AuditAction, AuditEntity } from './admin-audit-vocabulary';
import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';

/**
 * Field names never written to an audit payload, at any nesting depth.
 *
 * An audit log that captures a member's phone number or message text has turned
 * an accountability control into a second copy of the data it exists to
 * protect — and one that is, by design, retained longer than the record it
 * describes.
 */
const REDACTED_KEYS = new Set([
  'password',
  'secret',
  'twoFactorSecret',
  'token',
  'accessToken',
  'refreshToken',
  'email',
  'phone',
  'body',
  'text',
]);

export interface AuditInput {
  actorId?: string | null;
  action: AuditAction;
  entityType: AuditEntity;
  entityId?: string | null;
  /** The member the event is about. Defaults to `entityId` when `entityType` is User. */
  targetUserId?: string | null;
  requestId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  actorIp?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AdminAuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Append one event.
   *
   * Takes an optional transaction client so the audit row commits with the
   * change it describes. An audit written afterwards is an audit that is
   * missing exactly the mutations that failed halfway.
   */
  async record(input: AuditInput, tx?: Prisma.TransactionClient): Promise<void> {
    const client = tx ?? this.prisma;

    await client.adminAuditEvent.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        targetUserId: targetOf(input),
        requestId: input.requestId ?? null,
        beforeState: redact(input.before) as never,
        afterState: redact(input.after) as never,
        // Hashed, not stored: enough to recognise one actor across events
        // without keeping an identifier nobody needs to read back.
        actorIpHash: input.actorIp ? hash(input.actorIp) : null,
        userAgentHash: input.userAgent ? hash(input.userAgent) : null,
      },
    });
  }

  /**
   * Same redaction, one round trip for many rows instead of one `record`
   * call per row — a bulk operation inside an interactive transaction has a 5s
   * default Prisma timeout; N sequential inserts risk blowing through it
   * where one `createMany` does not. No-op on an empty array (skip rather
   * than an empty `createMany`, which Prisma rejects).
   */
  async recordMany(inputs: AuditInput[], tx?: Prisma.TransactionClient): Promise<void> {
    if (inputs.length === 0) return;
    const client = tx ?? this.prisma;

    await client.adminAuditEvent.createMany({
      data: inputs.map((input) => ({
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        targetUserId: targetOf(input),
        requestId: input.requestId ?? null,
        beforeState: redact(input.before) as never,
        afterState: redact(input.after) as never,
        actorIpHash: input.actorIp ? hash(input.actorIp) : null,
        userAgentHash: input.userAgent ? hash(input.userAgent) : null,
      })),
    });
  }
}

/**
 * Recursive: a secret nested two objects deep is still a secret. Exported so a
 * DI-free writer redacts through the exact same key set.
 */
export function redact(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value !== 'object') return value;

  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    out[key] = REDACTED_KEYS.has(key) ? '[redacted]' : redact(inner);
  }
  return out;
}

function targetOf(input: AuditInput): string | null {
  if (input.targetUserId !== undefined) return input.targetUserId;
  return input.entityType === AdminAuditEntity.USER ? (input.entityId ?? null) : null;
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32);
}
