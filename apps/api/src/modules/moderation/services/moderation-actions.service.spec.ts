import { getQueueToken } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ClearableField,
  DAY_MS,
  MemberStatus,
  ModerationActionType,
  ModerationErrorCode,
  UserFlagType,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { QUEUES } from '@jobs/contracts';
import { ModerationProducer } from '@jobs/producers';
import { SessionService } from '@core/auth/session.service';
import { MatchEndedReason, MatchesService } from '@modules/matches';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import {
  buildAdminAccount,
  buildBanEntry,
  buildModerationAction,
  buildUser,
  createEventsSpy,
  createPrismaMock,
  createQueueFake,
  createTestingModule,
  type PrismaMock,
  type QueueFake,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import type { AdminModerateUserInput } from '../dtos/admin-moderate-user.input';
import { BanEntryKind } from '../moderation.constants';
import { MODERATION_EVENTS } from '../moderation.events';
import { ModerationBanListChecker } from './ban-list.checker';
import { BanListService } from './ban-list.service';
import { ModerationActionsService } from './moderation-actions.service';
import { ModerationNoticesService } from './moderation-notices.service';
import { SuspensionExpiryService } from './suspension-expiry.service';

describe('ModerationActionsService', () => {
  let service: ModerationActionsService;
  let expiry: SuspensionExpiryService;
  let noticesService: ModerationNoticesService;
  let banListService: BanListService;
  let prisma: PrismaMock;
  let queue: QueueFake;
  let events: ReturnType<typeof createEventsSpy>;
  const audit = { record: jest.fn() };
  const sessions = { revokeAllForUser: jest.fn() };
  const matches = { endAllFor: jest.fn() };
  const banList = { valuesOf: jest.fn(), hashRaw: jest.fn() };
  const meta = { ip: '203.0.113.9', userAgent: 'jest' };
  const actor = buildAdminAccount({ email: 'mod@example.test' });
  const member = buildUser();

  const input = (o: Partial<AdminModerateUserInput> = {}): AdminModerateUserInput => ({
    userId: member.id,
    type: ModerationActionType.WARN,
    reason: 'harassment',
    note: 'Rude messages to several matches',
    ...o,
  });

  /** `moderationAction.create` echoes its data as the stored row. */
  const storeActions = () =>
    prisma.moderationAction.create.mockImplementation((async ({ data }: { data: object }) =>
      buildModerationAction({ id: 'action-1', ...data })) as never);

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    queue = createQueueFake();
    events = createEventsSpy();
    const module = await createTestingModule(
      [
        ModerationActionsService,
        SuspensionExpiryService,
        ModerationNoticesService,
        BanListService,
        ModerationProducer,
      ],
      [
        { token: PrismaService, useValue: prisma },
        { token: AdminAuditService, useValue: audit },
        { token: SessionService, useValue: sessions },
        { token: MatchesService, useValue: matches },
        { token: ModerationBanListChecker, useValue: banList },
        { token: EventEmitter2, useValue: events },
        { token: getQueueToken(QUEUES.moderation.name), useValue: queue },
      ],
    );
    service = module.get(ModerationActionsService);
    expiry = module.get(SuspensionExpiryService);
    noticesService = module.get(ModerationNoticesService);
    banListService = module.get(BanListService);
    prisma.user.findUnique.mockResolvedValue(member);
    storeActions();
    banList.valuesOf.mockResolvedValue([]);
  });

  afterEach(useRealClock);

  describe('act: validation (MOD-16)', () => {
    it('MOD-16: a note shorter than 10 characters is NOTE_REQUIRED', async () => {
      await expect(service.act(actor.id, input({ note: '  too short ' }), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOTE_REQUIRED,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('MOD-16: a blank reason key is REASON_REQUIRED', async () => {
      await expect(service.act(actor.id, input({ reason: '   ' }), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.REASON_REQUIRED,
      });
    });

    it('a suspension without days is INVALID_DURATION', async () => {
      await expect(
        service.act(actor.id, input({ type: ModerationActionType.SUSPEND }), meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.INVALID_DURATION,
      });
    });

    it('MOD-35: CLEAR_CONTENT without a field is FIELD_REQUIRED', async () => {
      await expect(
        service.act(actor.id, input({ type: ModerationActionType.CLEAR_CONTENT }), meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.FIELD_REQUIRED,
      });
    });

    it('an unknown or purged member is NOT_FOUND', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.act(actor.id, input(), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ purgedAt: TEST_NOW }));
      await expect(service.act(actor.id, input(), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
    });

    it('suspending a banned member is INVALID_TARGET', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: member.id, status: MemberStatus.BANNED }));
      await expect(
        service.act(actor.id, input({ type: ModerationActionType.SUSPEND, days: 7 }), meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.INVALID_TARGET,
      });
    });
  });

  describe('warn', () => {
    it('MOD-17: records the action with its audit entry in one transaction, trimmed', async () => {
      const result = await service.act(
        actor.id,
        input({ note: '  Rude messages to several matches  ' }),
        meta,
      );

      expect(result).toMatchObject({
        id: 'action-1',
        type: ModerationActionType.WARN,
        note: 'Rude messages to several matches',
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: actor.id,
          action: AdminAuditAction.USER_WARN,
          entityType: AdminAuditEntity.USER,
          entityId: member.id,
          before: { status: MemberStatus.ACTIVE, suspendedUntil: null },
          after: expect.objectContaining({
            status: MemberStatus.ACTIVE,
            actionId: 'action-1',
            reason: 'harassment',
          }),
          actorIp: meta.ip,
        }),
        prisma,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(sessions.revokeAllForUser).not.toHaveBeenCalled();
    });

    it('MOD-32: a warning moves an auto-hidden member back to active and closes the auto-hide flag', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: member.id, status: MemberStatus.HIDDEN }));
      await service.act(actor.id, input(), meta);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: { status: MemberStatus.ACTIVE, suspendedUntil: null },
      });
      expect(prisma.userFlag.updateMany).toHaveBeenCalledWith({
        where: { userId: member.id, type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
        data: { resolvedAt: TEST_NOW, resolution: ModerationActionType.WARN },
      });
    });

    it('emits the action event after the commit', async () => {
      await service.act(actor.id, input(), meta);
      expect(events.named(MODERATION_EVENTS.actionTaken)).toEqual([
        {
          event: MODERATION_EVENTS.actionTaken,
          payload: expect.objectContaining({ actionId: 'action-1', userId: member.id, type: 'WARN' }),
        },
      ]);
    });
  });

  describe('suspend', () => {
    it('suspends for N days, revokes every session and schedules the end at `until`', async () => {
      const until = new Date(TEST_NOW.getTime() + 7 * DAY_MS);
      const result = await service.act(
        actor.id,
        input({ type: ModerationActionType.SUSPEND, days: 7 }),
        meta,
      );

      expect(result.expiresAt).toEqual(until);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: { status: MemberStatus.SUSPENDED, suspendedUntil: until },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: AdminAuditAction.USER_SUSPEND }),
        prisma,
      );
      expect(sessions.revokeAllForUser).toHaveBeenCalledWith(member.id);
      expect(matches.endAllFor).not.toHaveBeenCalled();
      expect(queue.named(QUEUES.moderation.jobs.endSuspension)).toEqual([
        expect.objectContaining({
          data: { userId: member.id, actionId: 'action-1' },
          opts: expect.objectContaining({ delay: 7 * DAY_MS }),
        }),
      ]);
    });

    it('MOD-32: a member pending deletion has the suspension written to the status kept for restore (ACC-62)', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({
          id: member.id,
          status: MemberStatus.DELETED,
          deletedAt: TEST_NOW,
          statusBeforeDeletion: MemberStatus.ACTIVE,
        }),
      );
      await service.act(actor.id, input({ type: ModerationActionType.SUSPEND, days: 3 }), meta);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: {
          statusBeforeDeletion: MemberStatus.SUSPENDED,
          suspendedUntil: new Date(TEST_NOW.getTime() + 3 * DAY_MS),
        },
      });
    });

    it('a failed post-commit step is logged and does not fail the action', async () => {
      const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      sessions.revokeAllForUser.mockRejectedValueOnce(new Error('redis down'));
      await expect(
        service.act(actor.id, input({ type: ModerationActionType.SUSPEND, days: 1 }), meta),
      ).resolves.toMatchObject({
        id: 'action-1',
      });
      expect(log).toHaveBeenCalled();
    });
  });

  describe('ban', () => {
    it('MOD-20: writes every identity to the ban list in the same transaction, ends matches (MAT-33) and revokes sessions', async () => {
      banList.valuesOf.mockResolvedValue([
        { kind: BanEntryKind.EMAIL, valueHash: 'h-email' },
        { kind: BanEntryKind.PROVIDER_SUBJECT, valueHash: 'h-google' },
      ]);
      prisma.banEntry.createMany.mockResolvedValue({ count: 2 });

      await service.act(actor.id, input({ type: ModerationActionType.BAN }), meta);

      expect(banList.valuesOf).toHaveBeenCalledWith(member.id, prisma);
      expect(prisma.banEntry.createMany).toHaveBeenCalledWith({
        data: [
          {
            kind: 'EMAIL',
            valueHash: 'h-email',
            reason: 'harassment',
            userId: member.id,
            actionId: 'action-1',
            actorId: actor.id,
          },
          {
            kind: 'PROVIDER_SUBJECT',
            valueHash: 'h-google',
            reason: 'harassment',
            userId: member.id,
            actionId: 'action-1',
            actorId: actor.id,
          },
        ],
        skipDuplicates: true,
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: { status: MemberStatus.BANNED, suspendedUntil: null },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.USER_BAN,
          after: expect.objectContaining({ banEntries: { added: 2, removed: 0 } }),
        }),
        prisma,
      );
      expect(sessions.revokeAllForUser).toHaveBeenCalledWith(member.id);
      expect(matches.endAllFor).toHaveBeenCalledWith(member.id, MatchEndedReason.BANNED);
      expect(queue.jobs).toHaveLength(0);
    });

    it('MOD-18: an underage ban is stored with reason `underage` on its entries', async () => {
      banList.valuesOf.mockResolvedValue([{ kind: BanEntryKind.EMAIL, valueHash: 'h' }]);
      prisma.banEntry.createMany.mockResolvedValue({ count: 1 });
      await service.act(actor.id, input({ type: ModerationActionType.BAN, reason: 'underage' }), meta);
      expect(prisma.banEntry.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: [expect.objectContaining({ reason: 'underage' })] }),
      );
    });

    it('writes nothing to the ban list for a member without identities', async () => {
      await service.act(actor.id, input({ type: ModerationActionType.BAN }), meta);
      expect(prisma.banEntry.createMany).not.toHaveBeenCalled();
    });
  });

  describe('restore', () => {
    it('lifts a ban back to active and removes the entries its bans wrote, except `underage` (MOD-22, MOD-18)', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: member.id, status: MemberStatus.BANNED }));
      prisma.banEntry.deleteMany.mockResolvedValue({ count: 3 });

      await service.act(actor.id, input({ type: ModerationActionType.RESTORE, reason: 'mistake' }), meta);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: { status: MemberStatus.ACTIVE, suspendedUntil: null },
      });
      expect(prisma.banEntry.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: member.id,
          actionId: { not: null },
          reason: { not: 'underage' },
          action: { type: ModerationActionType.BAN },
        },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.USER_RESTORE,
          after: expect.objectContaining({ banEntries: { added: 0, removed: 3 } }),
        }),
        prisma,
      );
      // Matches ended by the ban are not reopened.
      expect(matches.endAllFor).not.toHaveBeenCalled();
    });

    it('restores a member who never finished onboarding to ONBOARDING', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ id: member.id, status: MemberStatus.SUSPENDED, onboardingCompletedAt: null }),
      );
      prisma.banEntry.deleteMany.mockResolvedValue({ count: 0 });
      await service.act(actor.id, input({ type: ModerationActionType.RESTORE }), meta);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: { status: MemberStatus.ONBOARDING, suspendedUntil: null },
      });
    });

    it('leaves the status of a member who is not sanctioned', async () => {
      prisma.banEntry.deleteMany.mockResolvedValue({ count: 0 });
      await service.act(actor.id, input({ type: ModerationActionType.RESTORE }), meta);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('clear content (MOD-35)', () => {
    it('blanks the field, keeps the old value in the audit entry only, and leaves an auto-hide open', async () => {
      prisma.profile.findUnique.mockResolvedValue({ bio: 'buy followers at spam.example' } as never);

      const result = await service.act(
        actor.id,
        input({ type: ModerationActionType.CLEAR_CONTENT, field: ClearableField.BIO }),
        meta,
      );

      expect(result.field).toBe(ClearableField.BIO);
      expect(prisma.profile.update).toHaveBeenCalledWith({
        where: { userId: member.id },
        data: { bio: null },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.USER_CLEAR_CONTENT,
          before: expect.objectContaining({ [ClearableField.BIO]: 'buy followers at spam.example' }),
        }),
        prisma,
      );
      expect(prisma.userFlag.updateMany).not.toHaveBeenCalled();
    });

    it('PRO-145: PROMPTS removes every prompt answer and audits them as `key: answer` lines', async () => {
      prisma.profilePrompt.findMany.mockResolvedValue([
        { promptKey: 'two_truths', answer: 'a' },
        { promptKey: 'green_flag', answer: 'b' },
      ] as never);
      await service.act(
        actor.id,
        input({ type: ModerationActionType.CLEAR_CONTENT, field: ClearableField.PROMPTS }),
        meta,
      );
      expect(prisma.profilePrompt.deleteMany).toHaveBeenCalledWith({ where: { userId: member.id } });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          before: expect.objectContaining({ PROMPTS: 'two_truths: a\ngreen_flag: b' }),
        }),
        prisma,
      );
    });
  });

  it('MOD-17: the report resolution runs inside the same transaction with the stored action', async () => {
    const within = jest.fn();
    await service.act(actor.id, input(), meta, within);
    expect(within).toHaveBeenCalledWith(prisma, expect.objectContaining({ id: 'action-1' }));
  });

  describe('endSuspension (MOD-32)', () => {
    const suspended = (o = {}) =>
      buildUser({
        id: member.id,
        status: MemberStatus.SUSPENDED,
        suspendedUntil: new Date(TEST_NOW.getTime() - 1000),
        ...o,
      });

    it('ends a suspension that ran out, audited with actor system and reason `suspension_expired`', async () => {
      prisma.user.findUnique.mockResolvedValue(suspended());
      prisma.moderationAction.findFirst.mockResolvedValue({ id: 'action-1' } as never);

      await expect(expiry.endSuspension(member.id, 'action-1')).resolves.toBe(true);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: { status: MemberStatus.ACTIVE, suspendedUntil: null },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: null,
          action: AdminAuditAction.USER_RESTORE,
          after: expect.objectContaining({ reason: 'suspension_expired' }),
        }),
        prisma,
      );
    });

    it('is a no-op for a job of an older suspension', async () => {
      prisma.user.findUnique.mockResolvedValue(suspended());
      prisma.moderationAction.findFirst.mockResolvedValue({ id: 'newer' } as never);
      await expect(expiry.endSuspension(member.id, 'action-1')).resolves.toBe(false);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('is a no-op before `until`, after a restore, or for an unknown member', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(
        suspended({ suspendedUntil: new Date(TEST_NOW.getTime() + 1000) }),
      );
      await expect(expiry.endSuspension(member.id)).resolves.toBe(false);
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ id: member.id }));
      await expect(expiry.endSuspension(member.id)).resolves.toBe(false);
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(expiry.endSuspension(member.id)).resolves.toBe(false);
    });

    it('writes to the kept status of a member pending deletion', async () => {
      prisma.user.findUnique.mockResolvedValue(
        suspended({
          status: MemberStatus.DELETED,
          deletedAt: TEST_NOW,
          statusBeforeDeletion: MemberStatus.SUSPENDED,
        }),
      );
      await expect(expiry.endSuspension(member.id)).resolves.toBe(true);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: member.id },
        data: { statusBeforeDeletion: MemberStatus.ACTIVE, suspendedUntil: null },
      });
    });

    it('the hourly sweep ends every suspension past `until` and swallows a failure', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: member.id }] as never);
      prisma.user.findUnique.mockResolvedValue(suspended());
      await expiry.sweepExpiredSuspensions();
      expect(prisma.user.update).toHaveBeenCalledTimes(1);

      jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      prisma.user.findMany.mockRejectedValue(new Error('db down'));
      await expect(expiry.sweepExpiredSuspensions()).resolves.toBeUndefined();
    });
  });

  describe('notices (MOD-33)', () => {
    it('lists unacknowledged warnings and cleared-content notices oldest first, without reason or note', async () => {
      prisma.moderationAction.findMany.mockResolvedValue([
        { id: 'w1', type: 'WARN', field: null, createdAt: TEST_NOW },
        { id: 'c1', type: 'CLEAR_CONTENT', field: 'BIO', createdAt: TEST_NOW },
      ] as never);

      const notices = await noticesService.notices(member.id);

      expect(prisma.moderationAction.findMany).toHaveBeenCalledWith({
        where: { userId: member.id, type: { in: ['WARN', 'CLEAR_CONTENT'] }, acknowledgedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true, type: true, field: true, createdAt: true },
      });
      expect(notices).toEqual([
        { id: 'w1', type: 'WARN', field: null, createdAt: TEST_NOW },
        { id: 'c1', type: 'CLEAR_CONTENT', field: 'BIO', createdAt: TEST_NOW },
      ]);
    });

    it("acknowledges only the member's own open notice", async () => {
      await expect(noticesService.acknowledge(member.id, 'w1')).resolves.toBe(true);
      expect(prisma.moderationAction.updateMany).toHaveBeenCalledWith({
        where: { id: 'w1', userId: member.id, type: { in: ['WARN', 'CLEAR_CONTENT'] }, acknowledgedAt: null },
        data: { acknowledgedAt: TEST_NOW },
      });
    });

    it('history returns the newest 100 actions', async () => {
      prisma.moderationAction.findMany.mockResolvedValue([buildModerationAction({ userId: member.id })]);
      await expect(service.history(member.id)).resolves.toHaveLength(1);
      expect(prisma.moderationAction.findMany).toHaveBeenCalledWith({
        where: { userId: member.id },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    });
  });

  describe('ban list screens (MOD-21..23)', () => {
    it('MOD-21: lists hash prefixes newest first with the acting AdminAccount email (NOL-128)', async () => {
      const rows = [
        buildBanEntry({ valueHash: 'abcdef0123456789'.repeat(4), actorId: actor.id }),
        buildBanEntry({ valueHash: 'f'.repeat(64), actorId: null }),
      ];
      prisma.banEntry.findMany.mockResolvedValue([...rows, buildBanEntry()]);
      prisma.adminAccount.findMany.mockResolvedValue([{ id: actor.id, email: actor.email }] as never);

      const page = await banListService.banEntries(2);

      expect(prisma.banEntry.findMany).toHaveBeenCalledWith({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 0,
        take: 3,
      });
      expect(page.data.map((e) => [e.hashPrefix, e.actorEmail])).toEqual([
        ['abcdef012345', actor.email],
        ['ffffffffffff', null],
      ]);
      expect(page.data[0]).not.toHaveProperty('valueHash');
      expect(page.pageInfo).toMatchObject({ hasNextPage: true, hasPreviousPage: false });
    });

    it('MOD-23: hashes a hand-added value, never stores it raw, and audits the add', async () => {
      banList.hashRaw.mockReturnValue('9'.repeat(64));
      prisma.banEntry.findUnique.mockResolvedValue(null);
      prisma.banEntry.create.mockImplementation((async ({ data }: { data: object }) =>
        buildBanEntry({ id: 'entry-1', ...data })) as never);
      prisma.adminAccount.findUnique.mockResolvedValue({ email: actor.email } as never);

      const entry = await banListService.addBanEntry(
        actor.id,
        {
          kind: BanEntryKind.EMAIL,
          value: 'Abuser@Example.com',
          reason: ' spam ',
          note: ' known spammer address ',
        },
        meta,
      );

      expect(banList.hashRaw).toHaveBeenCalledWith(BanEntryKind.EMAIL, 'Abuser@Example.com');
      const data = prisma.banEntry.create.mock.calls[0]![0].data;
      expect(data).toEqual({
        kind: 'EMAIL',
        valueHash: '9'.repeat(64),
        reason: 'spam',
        note: 'known spammer address',
        actorId: actor.id,
      });
      expect(JSON.stringify(data)).not.toContain('Abuser');
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.BAN_LIST_ADD,
          entityType: AdminAuditEntity.BAN_ENTRY,
          entityId: 'entry-1',
        }),
        prisma,
      );
      expect(entry).toMatchObject({ id: 'entry-1', hashPrefix: '999999999999', actorEmail: actor.email });
    });

    it('MOD-22: a value already listed keeps its original row and is not audited again', async () => {
      const existing = buildBanEntry({ id: 'old', actorId: null });
      banList.hashRaw.mockReturnValue(existing.valueHash);
      prisma.banEntry.findUnique.mockResolvedValue(existing);

      const entry = await banListService.addBanEntry(
        actor.id,
        { kind: BanEntryKind.EMAIL, value: 'x@y.z', reason: 'spam', note: 'again and again' },
        meta,
      );

      expect(entry.id).toBe('old');
      expect(prisma.banEntry.create).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('MOD-22: removes an entry by hand with the note, audited', async () => {
      const row = buildBanEntry({ id: 'entry-1' });
      prisma.banEntry.findUnique.mockResolvedValue(row);
      await expect(
        banListService.removeBanEntry(actor.id, { id: 'entry-1', note: ' added by mistake ' }, meta),
      ).resolves.toBe(true);
      expect(prisma.banEntry.delete).toHaveBeenCalledWith({ where: { id: 'entry-1' } });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.BAN_LIST_REMOVE,
          after: { note: 'added by mistake' },
        }),
        prisma,
      );
    });

    it('removing an unknown entry is NOT_FOUND', async () => {
      prisma.banEntry.findUnique.mockResolvedValue(null);
      await expect(
        banListService.removeBanEntry(actor.id, { id: 'nope', note: 'whatever note' }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
    });
  });
});
