import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import {
  AppealDecision,
  AppealStatus,
  Locale,
  MemberStatus,
  ModerationActionType,
  ModerationErrorCode,
} from '@repo/core';
import { EMAIL_SERVICE } from '@core/email/email.service.interface';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import {
  buildAdminAccount,
  buildBanAppeal,
  buildModerationAction,
  buildReport,
  buildUser,
  createConfigFake,
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { ModerationActionsService } from './moderation-actions.service';
import { AppealsService } from './appeals.service';

const tokenKey = (token: string) => `sanction-appeal:${createHash('sha256').update(token).digest('hex')}`;

describe('AppealsService', () => {
  let service: AppealsService;
  let prisma: PrismaMock;
  let redis: RedisService;
  const audit = { record: jest.fn() };
  const actions = { act: jest.fn() };
  const email = { send: jest.fn() };
  const meta = { ip: '198.51.100.7', userAgent: 'jest' };
  const moderator = buildAdminAccount({ email: 'mod@example.test' });
  const member = buildUser({
    status: MemberStatus.BANNED,
    email: 'banned@example.test',
    name: 'Banned Member',
  });
  const ban = buildModerationAction({
    userId: member.id,
    type: ModerationActionType.BAN,
    actorId: moderator.id,
    reason: 'harassment',
  });
  const message = 'I did not harass anyone, please look at it again.';

  const giveToken = async (token = 'tok', claim: object = { userId: member.id, actionId: ban.id }) => {
    await redis.getClient().set(tokenKey(token), JSON.stringify(claim));
    return token;
  };

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one in-memory store.
    await redis.getClient().flushall();
    const module = await createTestingModule(
      [AppealsService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: AdminAuditService, useValue: audit },
        { token: ModerationActionsService, useValue: actions },
        { token: ConfigService, useValue: createConfigFake({ publicWebUrl: 'https://heartflint.test' }) },
        { token: EMAIL_SERVICE, useValue: email },
      ],
    );
    service = module.get(AppealsService);
    email.send.mockResolvedValue(undefined);
  });

  afterEach(useRealClock);

  describe('submit (MOD-82)', () => {
    beforeEach(() => {
      prisma.moderationAction.findUnique.mockResolvedValue({ ...ban, appeal: null } as never);
      prisma.user.findUnique.mockResolvedValue(member);
      prisma.banAppeal.create.mockImplementation((async ({ data }: { data: object }) =>
        buildBanAppeal({ id: 'appeal-1', ...data })) as never);
    });

    it('burns the token and files a PENDING appeal with the trimmed message, locale and IP', async () => {
      const token = await giveToken();

      const appeal = await service.submit(
        { appealToken: ` ${token} `, message: `  ${message}  `, locale: Locale.VI },
        meta,
      );

      expect(appeal).toEqual({
        id: 'appeal-1',
        status: AppealStatus.PENDING,
        sanctionType: ModerationActionType.BAN,
        createdAt: TEST_NOW,
      });
      expect(prisma.banAppeal.create).toHaveBeenCalledWith({
        data: {
          userId: member.id,
          actionId: ban.id,
          sanctionType: 'BAN',
          message,
          locale: Locale.VI,
          ip: meta.ip,
        },
      });
      expect(await redis.getClient().get(tokenKey(token))).toBeNull();
    });

    it('MESSAGE_LENGTH for a message under 20 or over 2000 characters after trimming, without burning the token', async () => {
      const token = await giveToken();
      await expect(
        service.submit({ appealToken: token, message: `   ${'x'.repeat(19)}   ` }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.MESSAGE_LENGTH,
      });
      await expect(
        service.submit({ appealToken: token, message: 'x'.repeat(2001) }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.MESSAGE_LENGTH,
      });
      expect(await redis.getClient().get(tokenKey(token))).not.toBeNull();
      await expect(
        service.submit({ appealToken: token, message: 'x'.repeat(2000) }, meta),
      ).resolves.toMatchObject({ id: 'appeal-1' });
    });

    it('MOD-81: APPEAL_TOKEN_INVALID for an unknown, used or malformed token', async () => {
      await expect(service.submit({ appealToken: 'unknown', message }, meta)).rejects.toMatchObject({
        code: ModerationErrorCode.APPEAL_TOKEN_INVALID,
      });

      const token = await giveToken();
      await service.submit({ appealToken: token, message }, meta);
      await expect(service.submit({ appealToken: token, message }, meta)).rejects.toMatchObject({
        code: ModerationErrorCode.APPEAL_TOKEN_INVALID,
      });

      await redis.getClient().set(tokenKey('bad'), 'not json');
      await expect(service.submit({ appealToken: 'bad', message }, meta)).rejects.toMatchObject({
        code: ModerationErrorCode.APPEAL_TOKEN_INVALID,
      });
    });

    it('MOD-81: APPEAL_TOKEN_INVALID when the action is gone or belongs to someone else', async () => {
      prisma.moderationAction.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.submit({ appealToken: await giveToken('t1'), message }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.APPEAL_TOKEN_INVALID,
      });
      const token = await giveToken('t2', { userId: 'someone-else', actionId: ban.id });
      await expect(service.submit({ appealToken: token, message }, meta)).rejects.toMatchObject({
        code: ModerationErrorCode.APPEAL_TOKEN_INVALID,
      });
    });

    it('ALREADY_APPEALED for a second appeal on the same action, also when the insert races', async () => {
      prisma.moderationAction.findUnique.mockResolvedValueOnce({
        ...ban,
        appeal: buildBanAppeal({ actionId: ban.id }),
      } as never);
      await expect(
        service.submit({ appealToken: await giveToken('t1'), message }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_APPEALED,
      });

      prisma.banAppeal.create.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002' }));
      await expect(
        service.submit({ appealToken: await giveToken('t2'), message }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_APPEALED,
      });
    });

    it('rethrows any other insert failure', async () => {
      prisma.banAppeal.create.mockRejectedValueOnce(new Error('db down'));
      await expect(service.submit({ appealToken: await giveToken(), message }, meta)).rejects.toThrow(
        'db down',
      );
    });

    it('MOD-82: NOT_ELIGIBLE when the sanction was lifted meanwhile', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: member.id, status: MemberStatus.ACTIVE }));
      await expect(service.submit({ appealToken: await giveToken(), message }, meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_ELIGIBLE,
      });
    });

    it('MOD-83: NOT_ELIGIBLE for a suspension that already ran out', async () => {
      const suspension = buildModerationAction({ userId: member.id, type: ModerationActionType.SUSPEND });
      prisma.moderationAction.findUnique.mockResolvedValue({ ...suspension, appeal: null } as never);
      prisma.user.findUnique.mockResolvedValue(
        buildUser({
          id: member.id,
          status: MemberStatus.SUSPENDED,
          suspendedUntil: new Date(TEST_NOW.getTime() - 1),
        }),
      );
      await expect(
        service.submit(
          { appealToken: await giveToken('t', { userId: member.id, actionId: suspension.id }), message },
          meta,
        ),
      ).rejects.toMatchObject({ code: ModerationErrorCode.NOT_ELIGIBLE });
    });

    it('MOD-80: a live suspension can be appealed', async () => {
      const suspension = buildModerationAction({ userId: member.id, type: ModerationActionType.SUSPEND });
      prisma.moderationAction.findUnique.mockResolvedValue({ ...suspension, appeal: null } as never);
      prisma.user.findUnique.mockResolvedValue(
        buildUser({
          id: member.id,
          status: MemberStatus.SUSPENDED,
          suspendedUntil: new Date(TEST_NOW.getTime() + 1000),
        }),
      );
      await expect(
        service.submit(
          { appealToken: await giveToken('t', { userId: member.id, actionId: suspension.id }), message },
          meta,
        ),
      ).resolves.toMatchObject({ sanctionType: 'SUSPEND' });
    });

    it('MOD-80: warnings are not appealable; a ban with reason `underage` neither (MOD-18)', async () => {
      prisma.moderationAction.findUnique.mockResolvedValueOnce({
        ...buildModerationAction({ userId: member.id }),
        appeal: null,
      } as never);
      await expect(
        service.submit({ appealToken: await giveToken('t1'), message }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_ELIGIBLE,
      });
      prisma.moderationAction.findUnique.mockResolvedValueOnce({
        ...ban,
        reason: 'underage',
        appeal: null,
      } as never);
      await expect(
        service.submit({ appealToken: await giveToken('t2'), message }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_ELIGIBLE,
      });
    });

    it('MOD-32: reads the kept status of a banned member pending deletion', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({
          id: member.id,
          status: MemberStatus.DELETED,
          deletedAt: TEST_NOW,
          statusBeforeDeletion: MemberStatus.BANNED,
        }),
      );
      await expect(service.submit({ appealToken: await giveToken(), message }, meta)).resolves.toMatchObject({
        id: 'appeal-1',
      });
    });
  });

  describe('queue (MOD-84)', () => {
    const pending = buildBanAppeal({ id: 'appeal-1', userId: member.id, actionId: ban.id });
    const withAction = { ...pending, action: { ...ban, _count: { banEntries: 2 } } };

    it('lists pending appeals oldest first with the member, the action, its actor email (NOL-128) and the reports', async () => {
      prisma.banAppeal.findMany.mockResolvedValue([withAction] as never);
      prisma.user.findMany.mockResolvedValue([
        { id: member.id, name: member.name, status: member.status },
      ] as never);
      prisma.adminAccount.findMany.mockResolvedValue([{ id: moderator.id, email: moderator.email }] as never);
      prisma.report.findMany.mockResolvedValue([
        { ...buildReport({ reportedId: member.id }), _count: { evidence: 1 } },
      ] as never);

      const page = await service.queue(null);

      expect(prisma.banAppeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: AppealStatus.PENDING },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: 21,
        }),
      );
      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { reportedId: member.id }, take: 20 }),
      );
      expect(page.data[0]).toMatchObject({
        id: 'appeal-1',
        userName: 'Banned Member',
        userStatus: MemberStatus.BANNED,
        action: { id: ban.id, type: 'BAN', actorName: moderator.email, banEntries: 2 },
        reports: [expect.objectContaining({ evidenceCount: 1 })],
      });
      expect(page.pageInfo.hasNextPage).toBe(false);
    });

    it('lists decided appeals newest first, and an empty page without lookups', async () => {
      prisma.banAppeal.findMany.mockResolvedValue([]);
      const page = await service.queue(AppealStatus.UPHELD, 500);
      expect(prisma.banAppeal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: AppealStatus.UPHELD },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 101,
        }),
      );
      expect(page.data).toEqual([]);
      expect(prisma.user.findMany).not.toHaveBeenCalled();
    });
  });

  describe('decide (MOD-85..88)', () => {
    const pending = buildBanAppeal({ id: 'appeal-1', userId: member.id, actionId: ban.id, locale: 'en' });
    const note = 'Evidence shows the messages were mutual banter';

    beforeEach(() => {
      prisma.banAppeal.findUnique.mockResolvedValue({ ...pending, action: ban } as never);
      prisma.banAppeal.updateMany.mockResolvedValue({ count: 1 });
      prisma.banAppeal.findUniqueOrThrow.mockResolvedValue({
        ...pending,
        action: { ...ban, _count: { banEntries: 0 } },
      } as never);
      prisma.user.findMany.mockResolvedValue([]);
      prisma.adminAccount.findMany.mockResolvedValue([]);
      prisma.report.findMany.mockResolvedValue([]);
      actions.act.mockImplementation(async (_actor, _input, _meta, within) => {
        await within(prisma, buildModerationAction({ type: ModerationActionType.RESTORE }));
      });
    });

    it('MOD-85: NOTE_REQUIRED under 10 characters, NOT_FOUND for an unknown appeal, ALREADY_RESOLVED once decided', async () => {
      await expect(
        service.decide(
          moderator.id,
          { appealId: 'appeal-1', decision: AppealDecision.UPHOLD, note: ' short ' },
          meta,
        ),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.NOTE_REQUIRED,
      });
      prisma.banAppeal.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.decide(moderator.id, { appealId: 'x', decision: AppealDecision.UPHOLD, note }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
      prisma.banAppeal.findUnique.mockResolvedValueOnce({
        ...pending,
        status: AppealStatus.UPHELD,
        action: ban,
      } as never);
      await expect(
        service.decide(moderator.id, { appealId: 'appeal-1', decision: AppealDecision.UPHOLD, note }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
    });

    it('MOD-87: upholding closes the appeal with the note, audits `appeal.uphold` and mails the member (MOD-88)', async () => {
      prisma.user.findUnique.mockResolvedValue(member);

      const item = await service.decide(
        moderator.id,
        { appealId: 'appeal-1', decision: AppealDecision.UPHOLD, note: ` ${note} ` },
        meta,
      );

      expect(item.id).toBe('appeal-1');
      expect(actions.act).not.toHaveBeenCalled();
      expect(prisma.banAppeal.updateMany).toHaveBeenCalledWith({
        where: { id: 'appeal-1', status: AppealStatus.PENDING },
        data: { status: AppealStatus.UPHELD, note, decidedById: moderator.id, decidedAt: TEST_NOW },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: moderator.id,
          action: AdminAuditAction.APPEAL_UPHOLD,
          entityType: AdminAuditEntity.APPEAL,
          entityId: 'appeal-1',
          before: { status: AppealStatus.PENDING },
          after: expect.objectContaining({ status: AppealStatus.UPHELD, note, actionId: ban.id }),
        }),
        prisma,
      );
      expect(email.send).toHaveBeenCalledWith('appeal-decided', member.email, {
        outcome: 'upheld',
        sanction: 'ban',
        linkUrl: 'https://heartflint.test/community-guidelines',
        locale: 'en',
      });
      expect(JSON.stringify(email.send.mock.calls)).not.toContain(note);
    });

    it('MOD-86: overturning a ban runs `restore` with reason `appeal_overturned` and closes the appeal in its transaction', async () => {
      prisma.user.findUnique.mockResolvedValue(member);

      await service.decide(
        moderator.id,
        { appealId: 'appeal-1', decision: AppealDecision.OVERTURN, note },
        meta,
      );

      expect(actions.act).toHaveBeenCalledWith(
        moderator.id,
        { userId: member.id, type: ModerationActionType.RESTORE, reason: 'appeal_overturned', note },
        meta,
        expect.any(Function),
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: AdminAuditAction.APPEAL_OVERTURN }),
        prisma,
      );
      expect(email.send).toHaveBeenCalledWith(
        'appeal-decided',
        member.email,
        expect.objectContaining({ outcome: 'overturned', linkUrl: 'https://heartflint.test/sign-in' }),
      );
    });

    it('MOD-86: a ban already lifted but with list entries left still restores; with none, only the appeal closes', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: member.id, status: MemberStatus.ACTIVE }));
      prisma.banEntry.count.mockResolvedValueOnce(2);
      await service.decide(
        moderator.id,
        { appealId: 'appeal-1', decision: AppealDecision.OVERTURN, note },
        meta,
      );
      expect(actions.act).toHaveBeenCalledTimes(1);

      actions.act.mockClear();
      prisma.banEntry.count.mockResolvedValueOnce(0);
      await service.decide(
        moderator.id,
        { appealId: 'appeal-1', decision: AppealDecision.OVERTURN, note },
        meta,
      );
      expect(actions.act).not.toHaveBeenCalled();
      expect(prisma.banAppeal.updateMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: AppealStatus.OVERTURNED }) }),
      );
    });

    it('MOD-83: an overturned suspension that already ended only closes the appeal', async () => {
      prisma.banAppeal.findUnique.mockResolvedValue({
        ...pending,
        sanctionType: 'SUSPEND',
        action: ban,
      } as never);
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: member.id, status: MemberStatus.ACTIVE }));
      await service.decide(
        moderator.id,
        { appealId: 'appeal-1', decision: AppealDecision.OVERTURN, note },
        meta,
      );
      expect(actions.act).not.toHaveBeenCalled();
      expect(prisma.banEntry.count).not.toHaveBeenCalled();
    });

    it('ALREADY_RESOLVED when another moderator decided it first (the update matched nothing)', async () => {
      prisma.user.findUnique.mockResolvedValue(member);
      prisma.banAppeal.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.decide(moderator.id, { appealId: 'appeal-1', decision: AppealDecision.UPHOLD, note }, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
      expect(audit.record).not.toHaveBeenCalled();
      expect(email.send).not.toHaveBeenCalled();
    });

    it('MOD-88: the mail follows the appeal locale (VI link prefix), else the member locale', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ id: member.id, email: member.email, status: MemberStatus.BANNED, locale: 'vi' }),
      );
      prisma.banAppeal.findUnique.mockResolvedValue({ ...pending, locale: '', action: ban } as never);
      await service.decide(
        moderator.id,
        { appealId: 'appeal-1', decision: AppealDecision.UPHOLD, note },
        meta,
      );
      expect(email.send).toHaveBeenCalledWith(
        'appeal-decided',
        member.email,
        expect.objectContaining({ locale: 'vi', linkUrl: 'https://heartflint.test/vi/community-guidelines' }),
      );
    });

    it('MOD-88: a phone-only member gets no mail, and a failed mail never fails the decision', async () => {
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ id: member.id, email: `phone-${member.id}@phone.invalid` }),
      );
      await service.decide(
        moderator.id,
        { appealId: 'appeal-1', decision: AppealDecision.UPHOLD, note },
        meta,
      );
      expect(email.send).not.toHaveBeenCalled();

      jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      prisma.user.findUnique.mockResolvedValue(member);
      email.send.mockRejectedValue(new Error('smtp down'));
      await expect(
        service.decide(moderator.id, { appealId: 'appeal-1', decision: AppealDecision.UPHOLD, note }, meta),
      ).resolves.toMatchObject({ id: 'appeal-1' });
    });
  });
});
