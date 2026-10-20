import { createHash } from 'crypto';
import { createPrismaMock, type PrismaMock } from '@test/index';
import { AdminAuditAction, AdminAuditEntity } from '../admin-audit-vocabulary';
import { AdminAuditService, redact } from './admin-audit.service';

describe('redact', () => {
  it('MOD-26: replaces secrets and personal data at any depth', () => {
    expect(
      redact({ role: 'ADMIN', password: 'x', nested: { token: 't', list: [{ email: 'a@b.co', ok: 1 }] } }),
    ).toEqual({
      role: 'ADMIN',
      password: '[redacted]',
      nested: { token: '[redacted]', list: [{ email: '[redacted]', ok: 1 }] },
    });
  });

  it.each([null, undefined])('maps %p to null', (v) => expect(redact(v)).toBeNull());
  it('passes primitives through', () => expect(redact(5)).toBe(5));
});

describe('AdminAuditService', () => {
  let prisma: PrismaMock;
  let service: AdminAuditService;
  const hash = (v: string) => createHash('sha256').update(v).digest('hex').slice(0, 32);

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new AdminAuditService(prisma);
  });

  it('ADM-6: appends one event with redacted state and hashed ip / user agent (never the raw values)', async () => {
    await service.record({
      actorId: 'a1',
      action: AdminAuditAction.ADMIN_CREATE,
      entityType: AdminAuditEntity.ADMIN_ACCOUNT,
      entityId: 'a2',
      after: { role: 'ADMIN', email: 'x@y.co' },
      actorIp: '1.1.1.1',
      userAgent: 'ua',
    });
    expect(prisma.adminAuditEvent.create).toHaveBeenCalledWith({
      data: {
        actorId: 'a1',
        action: AdminAuditAction.ADMIN_CREATE,
        entityType: AdminAuditEntity.ADMIN_ACCOUNT,
        entityId: 'a2',
        targetUserId: null,
        requestId: null,
        beforeState: null,
        afterState: { role: 'ADMIN', email: '[redacted]' },
        actorIpHash: hash('1.1.1.1'),
        userAgentHash: hash('ua'),
      },
    });
  });

  it('writes through the transaction client when given one, so the audit commits with the change', async () => {
    const tx = { adminAuditEvent: { create: jest.fn() } };
    await service.record(
      { action: AdminAuditAction.ADMIN_SIGN_OUT, entityType: AdminAuditEntity.ADMIN_ACCOUNT },
      tx as never,
    );
    expect(tx.adminAuditEvent.create).toHaveBeenCalledTimes(1);
    expect(prisma.adminAuditEvent.create).not.toHaveBeenCalled();
  });

  it('defaults the target member to the entity id for User events only', async () => {
    await service.record({
      action: AdminAuditAction.ADMIN_SIGN_OUT,
      entityType: AdminAuditEntity.USER,
      entityId: 'u1',
    });
    await service.record({
      action: AdminAuditAction.ADMIN_SIGN_OUT,
      entityType: AdminAuditEntity.ADMIN_ACCOUNT,
      entityId: 'a1',
    });
    await service.record({
      action: AdminAuditAction.ADMIN_SIGN_OUT,
      entityType: AdminAuditEntity.USER,
      entityId: 'u1',
      targetUserId: null,
    });
    const targets = prisma.adminAuditEvent.create.mock.calls.map(
      (c) => (c[0] as { data: { targetUserId: string | null } }).data.targetUserId,
    );
    expect(targets).toEqual(['u1', null, null]);
  });

  it('recordMany writes one createMany and skips an empty list', async () => {
    await service.recordMany([]);
    expect(prisma.adminAuditEvent.createMany).not.toHaveBeenCalled();
    await service.recordMany([
      {
        action: AdminAuditAction.ADMIN_SIGN_OUT,
        entityType: AdminAuditEntity.USER,
        entityId: 'u1',
        after: { text: 'secret' },
      },
      { action: AdminAuditAction.ADMIN_SIGN_OUT, entityType: AdminAuditEntity.USER, entityId: 'u2' },
    ]);
    const { data } = prisma.adminAuditEvent.createMany.mock.calls[0]![0] as {
      data: Record<string, unknown>[];
    };
    expect(data).toHaveLength(2);
    expect(data[0]).toMatchObject({ targetUserId: 'u1', afterState: { text: '[redacted]' } });
  });
});
