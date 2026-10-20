import {
  DevicePlatform,
  ErrorCode,
  FileFeatureType,
  SupportCategory,
  SupportErrorCode,
  SupportRequestStatus,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { encodeCursor } from '@shared/pagination/cursor';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import { FilesService } from '@modules/files/files.service';
import {
  buildAdminAccount,
  buildSupportRequest,
  buildUser,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { SupportMailService } from './support-mail.service';
import { SupportService } from './support.service';

describe('SupportService', () => {
  let service: SupportService;
  let prisma: PrismaMock;
  const audit = { record: jest.fn() };
  const mail = { requestReceived: jest.fn(), reply: jest.fn() };
  const files = {
    createPresignedUpload: jest.fn(),
    getFile: jest.fn(),
    confirmUpload: jest.fn(),
    attach: jest.fn(),
    getReadUrl: jest.fn(),
  };
  const meta = { ip: '203.0.113.3', userAgent: 'jest' };
  const staff = buildAdminAccount();
  const member = buildUser({ email: 'member@example.test', firstName: 'Lan' });
  const id = (n: number) => `0190a000-0000-7000-8000-${String(n).padStart(12, '0')}`;

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [SupportService],
      [
        { token: PrismaService, useValue: prisma },
        { token: AdminAuditService, useValue: audit },
        { token: SupportMailService, useValue: mail },
        { token: FilesService, useValue: files },
      ],
    );
    service = module.get(SupportService);
    prisma.supportRequest.create.mockImplementation((async ({ data }: { data: object }) =>
      buildSupportRequest({ id: id(1), ...data })) as never);
    files.getReadUrl.mockResolvedValue('https://s3.test/signed');
  });

  afterEach(useRealClock);

  describe('screenshot upload (APP-20b, ENG-70)', () => {
    it('createScreenshotUpload always asks for a private SUPPORT_SCREENSHOT of the member', async () => {
      files.createPresignedUpload.mockResolvedValue({ uploadUrl: 'u' });
      await service.createScreenshotUpload(member.id, {
        filename: 'shot.png',
        contentType: 'image/png',
        fileSize: 1000,
      });
      expect(files.createPresignedUpload).toHaveBeenCalledWith(
        {
          filename: 'shot.png',
          contentType: 'image/png',
          fileSize: 1000,
          featureType: FileFeatureType.SUPPORT_SCREENSHOT,
          isPublic: false,
        },
        member.id,
      );
    });

    it("confirmScreenshotUpload confirms the member's own screenshot", async () => {
      files.getFile.mockResolvedValue({ id: 'f1', featureType: FileFeatureType.SUPPORT_SCREENSHOT });
      files.confirmUpload.mockResolvedValue({ id: 'f1', status: 'UPLOADED' });
      await expect(service.confirmScreenshotUpload(member.id, 'f1')).resolves.toMatchObject({ id: 'f1' });
      expect(files.getFile).toHaveBeenCalledWith('f1', member.id);
    });

    it('confirmScreenshotUpload refuses any other feature with INVALID_ATTACHMENT', async () => {
      files.getFile.mockResolvedValue({ id: 'f1', featureType: FileFeatureType.PROFILE_PHOTO });
      await expect(service.confirmScreenshotUpload(member.id, 'f1')).rejects.toMatchObject({
        code: SupportErrorCode.INVALID_ATTACHMENT,
      });
      expect(files.confirmUpload).not.toHaveBeenCalled();
    });
  });

  describe('submit (APP-15, APP-18, APP-20b)', () => {
    const input = {
      category: SupportCategory.BUG,
      message: '  The app crashes on the matches tab.  ',
      appVersion: '1.2.0',
      platform: DevicePlatform.IOS,
      locale: 'vi' as const,
    };

    it('stores a signed-in request with the trimmed message and the device fields, then queues the mail', async () => {
      prisma.user.findUnique.mockResolvedValue({ email: member.email } as never);

      const result = await service.submit(member.id, { ...input });

      expect(prisma.supportRequest.create).toHaveBeenCalledWith({
        data: {
          userId: member.id,
          email: null,
          category: SupportCategory.BUG,
          message: 'The app crashes on the matches tab.',
          appVersion: '1.2.0',
          platform: 'IOS',
          locale: 'vi',
          attachmentFileId: null,
        },
      });
      expect(mail.requestReceived).toHaveBeenCalledWith({
        category: SupportCategory.BUG,
        message: 'The app crashes on the matches tab.',
        appVersion: '1.2.0',
        platform: 'IOS',
        locale: 'vi',
        requesterEmail: member.email,
      });
      expect(result).toMatchObject({
        id: id(1),
        status: SupportRequestStatus.OPEN,
        attachmentUrl: null,
        accountEmail: null,
      });
    });

    it('stores an anonymous request with its lower-cased email', async () => {
      await service.submit(null, {
        category: SupportCategory.ACCOUNT,
        message: 'Cannot sign in at all',
        email: ' Visitor@Example.COM ',
      });
      expect(prisma.supportRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: null,
          email: 'visitor@example.com',
          appVersion: null,
          platform: null,
          locale: null,
        }),
      });
      expect(mail.requestReceived).toHaveBeenCalledWith(
        expect.objectContaining({ requesterEmail: 'visitor@example.com' }),
      );
    });

    it('EMAIL_REQUIRED for an anonymous request without an email', async () => {
      await expect(
        service.submit(null, {
          category: SupportCategory.OTHER,
          message: 'hello there, anyone?',
          email: '  ',
        }),
      ).rejects.toMatchObject({
        code: SupportErrorCode.EMAIL_REQUIRED,
      });
      expect(prisma.supportRequest.create).not.toHaveBeenCalled();
    });

    it('APP-20a: every category is accepted as given', async () => {
      for (const category of Object.values(SupportCategory)) {
        await service.submit(member.id, { category, message: 'A long enough message' });
      }
      expect(prisma.supportRequest.create.mock.calls.map(([args]) => args.data.category)).toEqual(
        Object.values(SupportCategory),
      );
    });

    it('APP-20b: claims a confirmed screenshot of the member in the same transaction and returns its signed URL', async () => {
      prisma.file.findUnique
        .mockResolvedValueOnce({ featureType: FileFeatureType.SUPPORT_SCREENSHOT } as never)
        .mockResolvedValueOnce({
          storageKey: 'files/u/support_screenshot/a.png',
          bucket: 'private',
        } as never);
      files.attach.mockResolvedValue(true);

      const result = await service.submit(member.id, { ...input, attachmentFileId: 'f1' });

      expect(files.attach).toHaveBeenCalledWith('f1', member.id, prisma);
      expect(prisma.supportRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ attachmentFileId: 'f1' }),
      });
      expect(files.getReadUrl).toHaveBeenCalledWith(
        'files/u/support_screenshot/a.png',
        'private',
        false,
        600,
      );
      expect(result.attachmentUrl).toBe('https://s3.test/signed');
    });

    it('APP-20b: INVALID_ATTACHMENT when signed out, for another feature, or for a file not confirmed / already claimed', async () => {
      await expect(
        service.submit(null, { ...input, email: 'a@b.co', attachmentFileId: 'f1' }),
      ).rejects.toMatchObject({
        code: SupportErrorCode.INVALID_ATTACHMENT,
      });

      prisma.file.findUnique.mockResolvedValueOnce({ featureType: FileFeatureType.CHAT_PHOTO } as never);
      await expect(service.submit(member.id, { ...input, attachmentFileId: 'f1' })).rejects.toMatchObject({
        code: SupportErrorCode.INVALID_ATTACHMENT,
      });

      prisma.file.findUnique.mockResolvedValueOnce(null);
      await expect(service.submit(member.id, { ...input, attachmentFileId: 'f1' })).rejects.toMatchObject({
        code: SupportErrorCode.INVALID_ATTACHMENT,
      });

      prisma.file.findUnique.mockResolvedValueOnce({
        featureType: FileFeatureType.SUPPORT_SCREENSHOT,
      } as never);
      files.attach.mockResolvedValueOnce(false);
      await expect(service.submit(member.id, { ...input, attachmentFileId: 'f1' })).rejects.toMatchObject({
        code: SupportErrorCode.INVALID_ATTACHMENT,
      });
      expect(prisma.supportRequest.create).not.toHaveBeenCalled();
      expect(mail.requestReceived).not.toHaveBeenCalled();
    });
  });

  describe('list (APP-20)', () => {
    const safety = buildSupportRequest({ id: id(5), category: SupportCategory.SAFETY, userId: member.id });
    const bug = buildSupportRequest({
      id: id(2),
      category: SupportCategory.BUG,
      userId: null,
      email: 'v@example.test',
    });

    beforeEach(() => {
      prisma.supportRequest.count.mockResolvedValue(2);
      prisma.user.findMany.mockResolvedValue([
        { id: member.id, email: member.email, firstName: 'Lan' },
      ] as never);
    });

    it('puts SAFETY first, then the rest, each oldest first, with the member email and first name (QA-13)', async () => {
      prisma.supportRequest.findMany.mockResolvedValueOnce([safety]).mockResolvedValueOnce([bug]);

      const page = await service.list({ first: 20 });

      expect(prisma.supportRequest.findMany).toHaveBeenNthCalledWith(1, {
        where: { AND: [{}, { category: SupportCategory.SAFETY }, {}] },
        orderBy: { id: 'asc' },
        take: 21,
      });
      expect(prisma.supportRequest.findMany).toHaveBeenNthCalledWith(2, {
        where: { AND: [{}, { category: { not: SupportCategory.SAFETY } }, {}] },
        orderBy: { id: 'asc' },
        take: 20,
      });
      expect(page.data.map((r) => r.id)).toEqual([id(5), id(2)]);
      expect(page.data[0]).toMatchObject({ accountEmail: member.email, memberFirstName: 'Lan' });
      expect(page.data[1]).toMatchObject({ accountEmail: null, email: 'v@example.test' });
      expect(page.totalCount).toBe(2);
      expect(page.pageInfo.hasNextPage).toBe(false);
    });

    it('filters by status and category, and continues the rest group after a group-1 cursor', async () => {
      prisma.supportRequest.findMany.mockResolvedValue([bug]);
      const after = encodeCursor({ g: 1, id: id(1) });

      await service.list({
        first: 10,
        after,
        status: SupportRequestStatus.OPEN,
        category: SupportCategory.BUG,
      });

      expect(prisma.supportRequest.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.supportRequest.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            { status: 'OPEN', category: 'BUG' },
            { category: { not: SupportCategory.SAFETY } },
            { id: { gt: id(1) } },
          ],
        },
        orderBy: { id: 'asc' },
        take: 11,
      });
      expect(prisma.supportRequest.count).toHaveBeenCalledWith({
        where: { status: 'OPEN', category: 'BUG' },
      });
    });

    it('does not read the rest group while the SAFETY group fills the page', async () => {
      prisma.supportRequest.findMany.mockResolvedValueOnce([
        safety,
        buildSupportRequest({ category: 'SAFETY' }),
      ]);
      const page = await service.list({ first: 1 });
      expect(prisma.supportRequest.findMany).toHaveBeenCalledTimes(1);
      expect(page.pageInfo.hasNextPage).toBe(true);
    });

    it('INVALID_CURSOR for a malformed cursor', async () => {
      await expect(service.list({ after: encodeCursor({ g: 3, id: 'x' }) })).rejects.toMatchObject({
        code: ErrorCode.INVALID_CURSOR,
      });
    });
  });

  describe('close (APP-19, ADM-32)', () => {
    const open = buildSupportRequest({
      id: id(1),
      userId: member.id,
      email: null,
      message: 'Original question',
      locale: 'vi',
    });

    beforeEach(() => {
      prisma.supportRequest.findUnique.mockResolvedValue(open);
      prisma.supportRequest.update.mockImplementation((async ({ data }: { data: object }) => ({
        ...open,
        ...data,
      })) as never);
      prisma.user.findUnique.mockResolvedValue({ email: member.email } as never);
      prisma.user.findMany.mockResolvedValue([]);
    });

    it('closes with an internal note and an audit entry in one transaction, without mailing', async () => {
      const result = await service.close(staff.id, { id: id(1), note: '  Fixed in 1.2.1  ' }, meta);

      expect(prisma.supportRequest.update).toHaveBeenCalledWith({
        where: { id: id(1) },
        data: {
          status: SupportRequestStatus.CLOSED,
          adminNote: 'Fixed in 1.2.1',
          closedById: staff.id,
          closedAt: TEST_NOW,
        },
      });
      expect(audit.record).toHaveBeenCalledWith(
        {
          actorId: staff.id,
          action: AdminAuditAction.SUPPORT_REQUEST_CLOSE,
          entityType: AdminAuditEntity.SUPPORT_REQUEST,
          entityId: id(1),
          before: { status: 'OPEN' },
          after: { status: 'CLOSED' },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        prisma,
      );
      expect(mail.reply).not.toHaveBeenCalled();
      expect(result).toMatchObject({ status: 'CLOSED', adminNote: 'Fixed in 1.2.1' });
    });

    it('keeps the earlier note when closing without one', async () => {
      prisma.supportRequest.findUnique.mockResolvedValue({ ...open, adminNote: 'earlier' });
      await service.close(staff.id, { id: id(1) }, meta);
      expect(prisma.supportRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ adminNote: 'earlier' }) }),
      );
    });

    it("APP-19: replyToMember mails the note to the account email in the request's language", async () => {
      await service.close(staff.id, { id: id(1), note: 'Please update the app', replyToMember: true }, meta);
      expect(mail.reply).toHaveBeenCalledWith(
        member.email,
        'Please update the app',
        'Original question',
        'vi',
      );
    });

    it('APP-19: the form email wins over the account email', async () => {
      prisma.supportRequest.findUnique.mockResolvedValue({ ...open, email: 'typed@example.test' });
      await service.close(staff.id, { id: id(1), note: 'Please update the app', replyToMember: true }, meta);
      expect(mail.reply).toHaveBeenCalledWith(
        'typed@example.test',
        expect.any(String),
        expect.any(String),
        'vi',
      );
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('NOT_FOUND for an unknown request', async () => {
      prisma.supportRequest.findUnique.mockResolvedValue(null);
      await expect(service.close(staff.id, { id: id(9) }, meta)).rejects.toMatchObject({
        code: SupportErrorCode.NOT_FOUND,
      });
    });

    it('APP-19: NOTE_REQUIRED to reply without a note', async () => {
      await expect(
        service.close(staff.id, { id: id(1), note: '   ', replyToMember: true }, meta),
      ).rejects.toMatchObject({
        code: SupportErrorCode.NOTE_REQUIRED,
      });
    });

    it('APP-19: NO_RECIPIENT to reply when there is no address', async () => {
      prisma.supportRequest.findUnique.mockResolvedValue({ ...open, userId: member.id, email: null });
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.close(staff.id, { id: id(1), note: 'Hello there', replyToMember: true }, meta),
      ).rejects.toMatchObject({
        code: SupportErrorCode.NO_RECIPIENT,
      });
      prisma.supportRequest.findUnique.mockResolvedValue({ ...open, userId: null, email: null });
      await expect(
        service.close(staff.id, { id: id(1), note: 'Hello there', replyToMember: true }, meta),
      ).rejects.toMatchObject({
        code: SupportErrorCode.NO_RECIPIENT,
      });
      expect(prisma.supportRequest.update).not.toHaveBeenCalled();
    });

    it('ADM-32: ALREADY_CLOSED for a closed request, which keeps who closed it and when', async () => {
      prisma.supportRequest.findUnique.mockResolvedValue({
        ...open,
        status: SupportRequestStatus.CLOSED,
        closedById: 'first',
        closedAt: TEST_NOW,
      });
      await expect(service.close(staff.id, { id: id(1), note: 'again' }, meta)).rejects.toMatchObject({
        code: SupportErrorCode.ALREADY_CLOSED,
      });
      expect(prisma.supportRequest.update).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });
  });
});
