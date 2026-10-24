import { getQueueToken } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { renderEmail } from '@repo/email';
import {
  CampaignSegment,
  CampaignStatus,
  DAY_MS,
  ErrorCode,
  Locale,
  MarketingErrorCode,
  MemberStatus,
} from '@repo/core';
import { EMAIL_SERVICE } from '@core/email/email.service.interface';
import { MAIL_SENDER } from '@core/email/mail-sender';
import type { Campaign } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { QUEUES } from '@jobs/contracts';
import { MarketingProducer } from '@jobs/producers';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { encodeCursor } from '@shared/pagination/cursor';
import {
  buildUser,
  createConfigFake,
  createPrismaMock,
  createQueueFake,
  createTestingModule,
  type PrismaMock,
  type QueueFake,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { CampaignAudienceService } from './campaign-audience.service';
import { CampaignContentService } from './campaign-content.service';
import { CampaignDeliveryService } from './campaign-delivery.service';
import { CampaignDispatchService } from './campaign-dispatch.service';
import { CampaignPreviewService } from './campaign-preview.service';
import { CampaignReaderService } from './campaign-reader.service';
import { CampaignsService } from './campaigns.service';
import { CampaignDeliveryStatus } from './marketing.constants';
import { MarketingConsentService } from './marketing-consent.service';
import { UnsubscribeTokenService } from './unsubscribe-token.service';

jest.mock('@repo/email', () => ({ renderEmail: jest.fn() }));

const WEB = 'https://web.test';
const API = 'https://api.test';
const FROM = 'Heart Flint <news@heartflint.test>';
const ADMIN_ID = 'admin-1';
const META = { ip: '203.0.113.7', userAgent: 'jest' };

function buildCampaign(o: Partial<Campaign> = {}): Campaign {
  return {
    id: 'c1',
    name: 'Spring',
    segment: CampaignSegment.ALL_OPTED_IN,
    status: CampaignStatus.DRAFT,
    subjectEn: 'Hello',
    subjectVi: 'Xin chào',
    previewEn: 'Preview',
    previewVi: '',
    bodyEn: 'Body',
    bodyVi: 'Nội dung',
    ctaLabelEn: 'Open',
    ctaLabelVi: 'Mở',
    ctaUrl: 'https://web.test/app',
    scheduledAt: null,
    startedAt: null,
    finishedAt: null,
    dispatchJobId: null,
    recipientCount: 0,
    createdById: ADMIN_ID,
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  };
}

const EMPTY_STATS = { recipients: 0, queued: 0, sent: 0, skipped: 0, failed: 0, opened: 0 };

describe('CampaignsService', () => {
  let service: CampaignsService;
  let reader: CampaignReaderService;
  let audience: CampaignAudienceService;
  let previews: CampaignPreviewService;
  let dispatcher: CampaignDispatchService;
  let deliveries: CampaignDeliveryService;
  let prisma: PrismaMock;
  let queue: QueueFake;
  const audit = { record: jest.fn() };
  const consent = { state: jest.fn(), isSuppressed: jest.fn() };
  const tokens = { sign: jest.fn((id: string) => `tok:${id}`) };
  const email = { send: jest.fn() };
  const sender = { send: jest.fn() };
  const render = renderEmail as jest.MockedFunction<typeof renderEmail>;

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    queue = createQueueFake();
    tokens.sign.mockImplementation((id: string) => `tok:${id}`);
    render.mockResolvedValue({ subject: 'S', html: '<p>H</p>', text: 'H' } as never);
    prisma.campaignDelivery.groupBy.mockResolvedValue([] as never);
    const module = await createTestingModule(
      [
        CampaignReaderService,
        CampaignAudienceService,
        CampaignContentService,
        CampaignsService,
        CampaignPreviewService,
        CampaignDeliveryService,
        CampaignDispatchService,
        MarketingProducer,
      ],
      [
        { token: PrismaService, useValue: prisma },
        { token: AdminAuditService, useValue: audit },
        { token: MarketingConsentService, useValue: consent },
        { token: UnsubscribeTokenService, useValue: tokens },
        { token: EMAIL_SERVICE, useValue: email },
        { token: MAIL_SENDER, useValue: sender },
        { token: getQueueToken(QUEUES.marketing.name), useValue: queue },
        {
          token: ConfigService,
          useValue: createConfigFake({ publicWebUrl: WEB, publicApiUrl: API, 'mail.marketingFrom': FROM }),
        },
      ],
    );
    service = module.get(CampaignsService);
    reader = module.get(CampaignReaderService);
    audience = module.get(CampaignAudienceService);
    previews = module.get(CampaignPreviewService);
    dispatcher = module.get(CampaignDispatchService);
    deliveries = module.get(CampaignDeliveryService);
  });

  afterEach(useRealClock);

  describe('list / get (ADM-34, MKT-18)', () => {
    it('ADM-34: pages by id desc, caps the page size and hides internal columns', async () => {
      const rows = [buildCampaign({ id: 'c3' }), buildCampaign({ id: 'c2' }), buildCampaign({ id: 'c1' })];
      prisma.campaign.findMany.mockResolvedValue(rows);
      const page = await reader.list({ first: 2 } as never);

      expect(prisma.campaign.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { id: 'desc' },
        take: 3,
      });
      expect(page.data.map((c) => c.id)).toEqual(['c3', 'c2']);
      expect(page.pageInfo).toMatchObject({
        hasNextPage: true,
        hasPreviousPage: false,
        endCursor: encodeCursor({ id: 'c2' }),
      });
      expect(page.data[0]).not.toHaveProperty('dispatchJobId');
      expect(page.data[0]).not.toHaveProperty('createdById');
      expect(page.data[0]).not.toHaveProperty('recipientCount');

      await reader.list({ first: 1000 } as never);
      expect(prisma.campaign.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ take: 101 }));
    });

    it('ADM-34: continues after the cursor id', async () => {
      prisma.campaign.findMany.mockResolvedValue([]);
      const page = await reader.list({ first: 10, after: encodeCursor({ id: 'c5' }) } as never);
      expect(prisma.campaign.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { lt: 'c5' } } }),
      );
      expect(page).toEqual({
        data: [],
        pageInfo: expect.objectContaining({ hasNextPage: false, hasPreviousPage: true }),
      });
      expect(prisma.campaignDelivery.groupBy).not.toHaveBeenCalled();
    });

    it('ENG-61: a malformed cursor throws INVALID_CURSOR', async () => {
      await expect(
        reader.list({ first: 10, after: encodeCursor({ nope: 1 }) } as never),
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_CURSOR,
      });
    });

    it('MKT-18: stats count deliveries per status and opens', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign());
      prisma.campaignDelivery.groupBy
        .mockResolvedValueOnce([
          { campaignId: 'c1', status: CampaignDeliveryStatus.QUEUED, _count: 1 },
          { campaignId: 'c1', status: CampaignDeliveryStatus.SENT, _count: 5 },
          { campaignId: 'c1', status: CampaignDeliveryStatus.SKIPPED, _count: 2 },
          { campaignId: 'c1', status: CampaignDeliveryStatus.FAILED, _count: 1 },
        ] as never)
        .mockResolvedValueOnce([{ campaignId: 'c1', _count: 3 }] as never);

      const campaign = await reader.get('c1');
      expect(campaign.stats).toEqual({ recipients: 9, queued: 1, sent: 5, skipped: 2, failed: 1, opened: 3 });
    });

    it('MKT-7: an unknown campaign throws CAMPAIGN_NOT_FOUND', async () => {
      prisma.campaign.findUnique.mockResolvedValue(null);
      await expect(reader.get('nope')).rejects.toMatchObject({
        code: MarketingErrorCode.CAMPAIGN_NOT_FOUND,
      });
    });
  });

  describe('create / update (MKT-7)', () => {
    const input = {
      name: '  Spring  ',
      segment: CampaignSegment.NO_PHOTOS,
      subjectEn: ' Hello ',
      subjectVi: ' Xin chào ',
      bodyEn: ' Body ',
      bodyVi: ' Nội dung ',
      ctaLabelEn: '   ',
      ctaLabelVi: ' Mở ',
      ctaUrl: null,
    };
    const content = {
      name: 'Spring',
      segment: CampaignSegment.NO_PHOTOS,
      subjectEn: 'Hello',
      subjectVi: 'Xin chào',
      previewEn: '',
      previewVi: '',
      bodyEn: 'Body',
      bodyVi: 'Nội dung',
      ctaLabelEn: null,
      ctaLabelVi: 'Mở',
      ctaUrl: null,
    };

    it('MKT-7: creates a trimmed draft and audits it in the same transaction', async () => {
      prisma.campaign.create.mockResolvedValue(
        buildCampaign({ name: 'Spring', segment: CampaignSegment.NO_PHOTOS }),
      );
      const campaign = await service.create(ADMIN_ID, input as never, META);

      expect(prisma.campaign.create).toHaveBeenCalledWith({ data: { ...content, createdById: ADMIN_ID } });
      expect(audit.record).toHaveBeenCalledWith(
        {
          actorId: ADMIN_ID,
          action: AdminAuditAction.CAMPAIGN_CREATE,
          entityType: AdminAuditEntity.CAMPAIGN,
          entityId: 'c1',
          after: { name: 'Spring', segment: CampaignSegment.NO_PHOTOS },
          actorIp: META.ip,
          userAgent: META.userAgent,
        },
        prisma,
      );
      expect(campaign.stats).toEqual(EMPTY_STATS);
    });

    it('MKT-7: updates a draft with an audited before/after', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign());
      prisma.campaign.update.mockResolvedValue(buildCampaign({ name: 'Spring' }));
      await service.update(ADMIN_ID, 'c1', { ...input, previewEn: ' P ' } as never, META);

      expect(prisma.campaign.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { ...content, previewEn: 'P' },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.CAMPAIGN_UPDATE,
          entityId: 'c1',
          before: expect.any(Object),
        }),
        prisma,
      );
    });

    it.each([
      CampaignStatus.SCHEDULED,
      CampaignStatus.SENDING,
      CampaignStatus.SENT,
      CampaignStatus.CANCELLED,
    ])('MKT-11: a %s campaign is not editable (CAMPAIGN_NOT_EDITABLE)', async (status) => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign({ status }));
      await expect(service.update(ADMIN_ID, 'c1', input as never, META)).rejects.toMatchObject({
        code: MarketingErrorCode.CAMPAIGN_NOT_EDITABLE,
      });
      expect(prisma.campaign.update).not.toHaveBeenCalled();
    });
  });

  describe('preview / testSend (MKT-13)', () => {
    it('MKT-13: previews in English with an inert test unsubscribe link', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign());
      expect(await previews.preview('c1', Locale.EN)).toEqual({ subject: 'S', html: '<p>H</p>' });
      expect(tokens.sign).toHaveBeenCalledWith('test-c1');
      expect(render).toHaveBeenCalledWith('marketing-campaign', {
        subject: 'Hello',
        preview: 'Preview',
        body: 'Body',
        ctaLabel: 'Open',
        ctaUrl: 'https://web.test/app',
        locale: 'en',
        firstName: null,
        unsubscribeUrl: `${WEB}/unsubscribe?token=${encodeURIComponent('tok:test-c1')}`,
      });
    });

    it('MKT-13: previews in Vietnamese under /vi, the preview text falling back to the subject', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign());
      await previews.preview('c1', Locale.VI);
      expect(render).toHaveBeenCalledWith(
        'marketing-campaign',
        expect.objectContaining({
          subject: 'Xin chào',
          preview: 'Xin chào',
          body: 'Nội dung',
          ctaLabel: 'Mở',
          locale: 'vi',
          unsubscribeUrl: `${WEB}/vi/unsubscribe?token=${encodeURIComponent('tok:test-c1')}`,
        }),
      );
    });

    it('MKT-13: test-sends to the admin with a [TEST] subject and audits it', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign());
      prisma.adminAccount.findUnique.mockResolvedValue({ email: 'admin@heartflint.test' } as never);
      expect(await previews.testSend(ADMIN_ID, 'c1', Locale.EN, META)).toBe(true);

      expect(email.send).toHaveBeenCalledWith(
        'marketing-campaign',
        'admin@heartflint.test',
        expect.objectContaining({
          subject: '[TEST] Hello',
          firstName: null,
          unsubscribeUrl: expect.stringContaining('tok%3Atest-c1'),
        }),
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.CAMPAIGN_TEST_SEND,
          entityId: 'c1',
          after: { locale: Locale.EN },
        }),
      );
      expect(prisma.campaignDelivery.create).not.toHaveBeenCalled();
    });

    it('MKT-13: an admin without an email gets NO_TEST_RECIPIENT', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign());
      prisma.adminAccount.findUnique.mockResolvedValue(null);
      await expect(previews.testSend(ADMIN_ID, 'c1', Locale.EN, META)).rejects.toMatchObject({
        code: MarketingErrorCode.NO_TEST_RECIPIENT,
      });
      expect(email.send).not.toHaveBeenCalled();
    });

    it('MKT-13: an unknown campaign gets CAMPAIGN_NOT_FOUND', async () => {
      prisma.campaign.findUnique.mockResolvedValue(null);
      await expect(previews.testSend(ADMIN_ID, 'nope', Locale.EN, META)).rejects.toMatchObject({
        code: MarketingErrorCode.CAMPAIGN_NOT_FOUND,
      });
    });
  });

  describe('schedule (MKT-11)', () => {
    beforeEach(() => prisma.campaign.findUnique.mockResolvedValue(buildCampaign()));

    it('MKT-11: enqueues a delayed dispatch and marks the campaign SCHEDULED with an audit', async () => {
      const at = new Date(TEST_NOW.getTime() + 2 * DAY_MS);
      await service.schedule(ADMIN_ID, 'c1', at, META);

      const jobId = `marketing:dispatch-campaign:c1-${at.getTime()}`;
      expect(queue.named(QUEUES.marketing.jobs.dispatchCampaign)).toEqual([
        {
          name: QUEUES.marketing.jobs.dispatchCampaign,
          data: { campaignId: 'c1' },
          opts: { jobId, delay: 2 * DAY_MS },
        },
      ]);
      expect(prisma.campaign.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { status: CampaignStatus.SCHEDULED, scheduledAt: at, dispatchJobId: jobId },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.CAMPAIGN_SCHEDULE,
          before: { status: CampaignStatus.DRAFT },
          after: { status: CampaignStatus.SCHEDULED, scheduledAt: at.toISOString() },
        }),
        prisma,
      );
    });

    it('MKT-11: a time up to a minute in the past sends now', async () => {
      await service.schedule(ADMIN_ID, 'c1', new Date(TEST_NOW.getTime() - 59_000), META);
      expect(queue.jobs[0]!.opts).toMatchObject({ delay: 0 });
      expect(prisma.campaign.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ scheduledAt: TEST_NOW }) }),
      );
    });

    it.each([
      ['an invalid date', new Date('nope')],
      ['more than a minute ago', new Date(TEST_NOW.getTime() - 61_000)],
      ['more than 30 days ahead', new Date(TEST_NOW.getTime() + 30 * DAY_MS + 1)],
    ])('MKT-11: refuses %s with INVALID_SCHEDULE', async (_label, at) => {
      await expect(service.schedule(ADMIN_ID, 'c1', at, META)).rejects.toMatchObject({
        code: MarketingErrorCode.INVALID_SCHEDULE,
      });
      expect(queue.add).not.toHaveBeenCalled();
    });

    it('MKT-11: only a draft can be scheduled (CAMPAIGN_NOT_EDITABLE)', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign({ status: CampaignStatus.SCHEDULED }));
      await expect(service.schedule(ADMIN_ID, 'c1', TEST_NOW, META)).rejects.toMatchObject({
        code: MarketingErrorCode.CAMPAIGN_NOT_EDITABLE,
      });
    });
  });

  describe('cancel (MKT-11)', () => {
    it('MKT-11: a scheduled campaign goes back to draft and its job is removed', async () => {
      const remove = jest.fn();
      queue.getJob.mockResolvedValue({ remove } as never);
      prisma.campaign.findUnique.mockResolvedValue(
        buildCampaign({ status: CampaignStatus.SCHEDULED, dispatchJobId: 'job-1' }),
      );
      prisma.campaign.updateMany.mockResolvedValue({ count: 1 });
      await service.cancel(ADMIN_ID, 'c1', META);

      expect(queue.getJob).toHaveBeenCalledWith('job-1');
      expect(remove).toHaveBeenCalled();
      expect(prisma.campaign.updateMany).toHaveBeenCalledWith({
        where: { id: 'c1', status: CampaignStatus.SCHEDULED },
        data: { status: CampaignStatus.DRAFT, dispatchJobId: null, scheduledAt: null },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.CAMPAIGN_CANCEL,
          before: { status: CampaignStatus.SCHEDULED },
          after: { status: CampaignStatus.DRAFT },
        }),
      );
    });

    it('MKT-11: a draft is cancelled for good', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign());
      prisma.campaign.updateMany.mockResolvedValue({ count: 1 });
      await service.cancel(ADMIN_ID, 'c1', META);
      expect(queue.getJob).not.toHaveBeenCalled();
      expect(prisma.campaign.updateMany).toHaveBeenCalledWith({
        where: { id: 'c1', status: CampaignStatus.DRAFT },
        data: { status: CampaignStatus.CANCELLED, dispatchJobId: null },
      });
    });

    it('MKT-11: a job that cannot be removed does not block the cancel', async () => {
      queue.getJob.mockRejectedValue(new Error('redis down') as never);
      prisma.campaign.findUnique.mockResolvedValue(
        buildCampaign({ status: CampaignStatus.SCHEDULED, dispatchJobId: 'job-1' }),
      );
      prisma.campaign.updateMany.mockResolvedValue({ count: 1 });
      await expect(service.cancel(ADMIN_ID, 'c1', META)).resolves.toMatchObject({ id: 'c1' });
    });

    it.each([CampaignStatus.SENDING, CampaignStatus.SENT, CampaignStatus.CANCELLED])(
      'MKT-11: a %s campaign cannot be cancelled (CAMPAIGN_NOT_EDITABLE)',
      async (status) => {
        prisma.campaign.findUnique.mockResolvedValue(buildCampaign({ status }));
        await expect(service.cancel(ADMIN_ID, 'c1', META)).rejects.toMatchObject({
          code: MarketingErrorCode.CAMPAIGN_NOT_EDITABLE,
        });
        expect(prisma.campaign.updateMany).not.toHaveBeenCalled();
      },
    );

    it('MKT-11: losing the race to the dispatch gives CAMPAIGN_NOT_EDITABLE and no audit', async () => {
      prisma.campaign.findUnique.mockResolvedValue(buildCampaign({ status: CampaignStatus.SCHEDULED }));
      prisma.campaign.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.cancel(ADMIN_ID, 'c1', META)).rejects.toMatchObject({
        code: MarketingErrorCode.CAMPAIGN_NOT_EDITABLE,
      });
      expect(audit.record).not.toHaveBeenCalled();
    });
  });

  describe('audienceSize (MKT-8)', () => {
    it.each(Object.values(CampaignSegment))('MKT-8: counts the %s audience', async (segment) => {
      prisma.$queryRaw.mockResolvedValue([{ count: BigInt(42) }] as never);
      expect(await audience.audienceSize(segment)).toBe(42);
    });

    it('MKT-8: an empty result is zero', async () => {
      prisma.$queryRaw.mockResolvedValue([] as never);
      expect(await audience.audienceSize(CampaignSegment.ALL_OPTED_IN)).toBe(0);
    });
  });

  describe('dispatch (MKT-12)', () => {
    it('MKT-12: does nothing unless the campaign is SCHEDULED or SENDING', async () => {
      prisma.campaign.updateMany.mockResolvedValue({ count: 0 });
      await dispatcher.dispatch({ campaignId: 'c1' });
      expect(prisma.campaign.updateMany).toHaveBeenCalledWith({
        where: { id: 'c1', status: { in: [CampaignStatus.SCHEDULED, CampaignStatus.SENDING] } },
        data: { status: CampaignStatus.SENDING, startedAt: TEST_NOW },
      });
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('MKT-12: creates deliveries batch by batch and enqueues one send job per queued delivery', async () => {
      prisma.campaign.updateMany.mockResolvedValue({ count: 1 });
      prisma.campaign.findUnique.mockResolvedValue(
        buildCampaign({ status: CampaignStatus.SENDING, segment: CampaignSegment.INACTIVE_14_DAYS }),
      );
      const full = Array.from({ length: 500 }, (_, i) => ({
        id: `u${String(i).padStart(3, '0')}`,
        locale: i === 0 ? Locale.VI : Locale.EN,
      }));
      prisma.$queryRaw
        .mockResolvedValueOnce(full as never)
        .mockResolvedValueOnce([{ id: 'u500', locale: Locale.EN }] as never);
      prisma.campaignDelivery.findMany
        .mockResolvedValueOnce([{ id: 'd1' }, { id: 'd2' }] as never)
        .mockResolvedValueOnce([{ id: 'd3' }] as never);
      prisma.campaignDelivery.count.mockResolvedValueOnce(501).mockResolvedValueOnce(3);

      await dispatcher.dispatch({ campaignId: 'c1' });

      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
      expect(prisma.campaignDelivery.createMany).toHaveBeenNthCalledWith(1, {
        data: expect.arrayContaining([
          { campaignId: 'c1', userId: 'u000', locale: 'vi' },
          { campaignId: 'c1', userId: 'u001', locale: 'en' },
        ]),
        skipDuplicates: true,
      });
      expect(prisma.campaignDelivery.findMany).toHaveBeenLastCalledWith({
        where: { campaignId: 'c1', userId: { in: ['u500'] }, status: CampaignDeliveryStatus.QUEUED },
        select: { id: true },
      });
      expect(queue.named(QUEUES.marketing.jobs.send)).toEqual(
        ['d1', 'd2', 'd3'].map((id) => ({
          name: QUEUES.marketing.jobs.send,
          data: { deliveryId: id },
          opts: { jobId: `marketing:send:${id}` },
        })),
      );
      expect(prisma.campaign.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { recipientCount: 501 },
      });
      // Deliveries still queued: the campaign stays SENDING.
      expect(prisma.campaign.updateMany).toHaveBeenCalledTimes(1);
    });

    it('MKT-12: an empty audience finishes the campaign as SENT', async () => {
      prisma.campaign.updateMany.mockResolvedValue({ count: 1 });
      prisma.campaign.findUnique.mockResolvedValue(
        buildCampaign({ status: CampaignStatus.SENDING, segment: CampaignSegment.NO_PHOTOS }),
      );
      prisma.$queryRaw.mockResolvedValue([] as never);
      prisma.campaignDelivery.count.mockResolvedValue(0);

      await dispatcher.dispatch({ campaignId: 'c1' });

      expect(prisma.campaignDelivery.createMany).not.toHaveBeenCalled();
      expect(prisma.campaign.updateMany).toHaveBeenLastCalledWith({
        where: { id: 'c1', status: CampaignStatus.SENDING },
        data: { status: CampaignStatus.SENT, finishedAt: TEST_NOW },
      });
    });
  });

  describe('send (MKT-9, MKT-10, MKT-14)', () => {
    const USER_ID = '0192f6a0-0000-7000-8000-000000000001';
    const delivery = (o: Record<string, unknown> = {}) =>
      ({
        id: 'd1',
        campaignId: 'c1',
        userId: USER_ID,
        status: CampaignDeliveryStatus.QUEUED,
        campaign: buildCampaign(),
        ...o,
      }) as never;
    const member = (o: Parameters<typeof buildUser>[0] = {}) =>
      buildUser({ id: USER_ID, email: 'ana@example.com', firstName: 'Ana', ...o });

    beforeEach(() => {
      prisma.campaignDelivery.findUnique.mockResolvedValue(delivery());
      prisma.user.findUnique.mockResolvedValue(member());
      consent.state.mockResolvedValue({ optIn: true });
      consent.isSuppressed.mockResolvedValue(false);
      prisma.campaignDelivery.findFirst.mockResolvedValue(null);
      prisma.campaignDelivery.count.mockResolvedValue(0);
      sender.send.mockResolvedValue({ messageId: '<m1>' });
    });

    const expectSkipped = () => {
      expect(prisma.campaignDelivery.updateMany).toHaveBeenCalledWith({
        where: { id: 'd1', status: CampaignDeliveryStatus.QUEUED },
        data: { status: CampaignDeliveryStatus.SKIPPED },
      });
      expect(sender.send).not.toHaveBeenCalled();
    };

    it.each([null, delivery({ status: CampaignDeliveryStatus.SENT })])(
      'MKT-12: a missing or handled delivery is left alone',
      async (row) => {
        prisma.campaignDelivery.findUnique.mockResolvedValue(row);
        await deliveries.send({ deliveryId: 'd1' }, false);
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
        expect(sender.send).not.toHaveBeenCalled();
      },
    );

    it('MKT-14: sends with List-Unsubscribe one-click headers and records the message id', async () => {
      await deliveries.send({ deliveryId: 'd1' }, false);

      expect(render).toHaveBeenCalledWith(
        'marketing-campaign',
        expect.objectContaining({
          firstName: 'Ana',
          locale: 'en',
          unsubscribeUrl: `${WEB}/unsubscribe?token=${encodeURIComponent(`tok:${USER_ID}`)}`,
        }),
      );
      expect(sender.send).toHaveBeenCalledWith({
        to: 'ana@example.com',
        subject: 'S',
        html: '<p>H</p>',
        text: 'H',
        from: FROM,
        headers: {
          'List-Unsubscribe': `<${API}/api/email/unsubscribe?token=${encodeURIComponent(`tok:${USER_ID}`)}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      });
      expect(prisma.campaignDelivery.update).toHaveBeenCalledWith({
        where: { id: 'd1' },
        data: { status: CampaignDeliveryStatus.SENT, sentAt: TEST_NOW, messageId: '<m1>', locale: Locale.EN },
      });
      expect(prisma.campaign.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: CampaignStatus.SENT, finishedAt: TEST_NOW } }),
      );
    });

    it('MKT-9: renders in Vietnamese for a VI member', async () => {
      prisma.user.findUnique.mockResolvedValue(member({ locale: Locale.VI } as never));
      await deliveries.send({ deliveryId: 'd1' }, false);
      expect(render).toHaveBeenCalledWith(
        'marketing-campaign',
        expect.objectContaining({ locale: 'vi', subject: 'Xin chào' }),
      );
      expect(prisma.campaignDelivery.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ locale: Locale.VI }) }),
      );
    });

    it.each<[string, () => void]>([
      ['the member is gone', () => prisma.user.findUnique.mockResolvedValue(null)],
      ['consent was withdrawn', () => consent.state.mockResolvedValue({ optIn: false })],
      [
        'the account is inactive',
        () => prisma.user.findUnique.mockResolvedValue(member({ isActive: false })),
      ],
      [
        'it is a demo account',
        () => prisma.user.findUnique.mockResolvedValue(member({ isDemo: true } as never)),
      ],
      [
        'the account is deleted',
        () => prisma.user.findUnique.mockResolvedValue(member({ deletedAt: TEST_NOW })),
      ],
      [
        'the member is banned',
        () => prisma.user.findUnique.mockResolvedValue(member({ status: MemberStatus.BANNED } as never)),
      ],
      [
        'the address is a placeholder',
        () => prisma.user.findUnique.mockResolvedValue(member({ email: 'x@deleted.invalid' })),
      ],
      ['the address is suppressed', () => consent.isSuppressed.mockResolvedValue(true)],
    ])('MKT-9: skips the delivery when %s', async (_label, arrange) => {
      arrange();
      await deliveries.send({ deliveryId: 'd1' }, false);
      expectSkipped();
    });

    it('MKT-10: skips when the member got a marketing email in the last 7 days', async () => {
      prisma.campaignDelivery.findFirst.mockResolvedValue({ id: 'other' } as never);
      await deliveries.send({ deliveryId: 'd1' }, false);
      expect(prisma.campaignDelivery.findFirst).toHaveBeenCalledWith({
        where: {
          userId: USER_ID,
          status: CampaignDeliveryStatus.SENT,
          sentAt: { gte: new Date(TEST_NOW.getTime() - 7 * DAY_MS) },
          NOT: { id: 'd1' },
        },
        select: { id: true },
      });
      expectSkipped();
    });

    it('MKT-12: a transport failure is rethrown so the queue retries', async () => {
      sender.send.mockRejectedValue(new Error('smtp 421'));
      await expect(deliveries.send({ deliveryId: 'd1' }, false)).rejects.toThrow('smtp 421');
      expect(prisma.campaignDelivery.updateMany).not.toHaveBeenCalled();
    });

    it('MKT-12: the last attempt marks the delivery FAILED', async () => {
      sender.send.mockRejectedValue(new Error('smtp 550'));
      await deliveries.send({ deliveryId: 'd1' }, true);
      expect(prisma.campaignDelivery.updateMany).toHaveBeenCalledWith({
        where: { id: 'd1', status: CampaignDeliveryStatus.QUEUED },
        data: { status: CampaignDeliveryStatus.FAILED },
      });
    });
  });
});
