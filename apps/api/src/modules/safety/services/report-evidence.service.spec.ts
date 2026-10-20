import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import {
  buildMessage,
  buildPhoto,
  buildUser,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
} from '@test/index';
import { ReportEvidenceService } from './report-evidence.service';

const TARGET = 'bbbbbbbb-0000-4000-8000-000000000002';

describe('ReportEvidenceService', () => {
  let service: ReportEvidenceService;
  let prisma: PrismaMock;
  const s3 = { copyObject: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [ReportEvidenceService],
      [
        { token: PrismaService, useValue: prisma },
        { token: S3Service, useValue: s3 },
      ],
    );
    service = module.get(ReportEvidenceService);
    s3.copyObject.mockResolvedValue(undefined);
    prisma.user.findUnique.mockResolvedValue(buildUser({ id: TARGET, firstName: 'Lan' }));
    prisma.profile.findUnique.mockResolvedValue({
      bio: 'hi',
      jobTitle: null,
      company: null,
      school: 'HCMUS',
    } as never);
    prisma.photo.findMany.mockResolvedValue([]);
    prisma.message.findMany.mockResolvedValue([]);
    prisma.conversation.count.mockResolvedValue(1);
  });

  it('snapshots the profile and copies every photo under one evidence/ folder (SAF-12)', async () => {
    const photo = buildPhoto({
      id: 'p1',
      userId: TARGET,
      storageKey: 'files/u/profile_photo/a.jpg',
      bucket: 'b',
      position: 0,
    });
    prisma.photo.findMany.mockResolvedValue([photo]);
    const { profileSnapshot, chatSnapshot } = await service.snapshot(TARGET, null);

    expect(chatSnapshot).toBeNull();
    expect(profileSnapshot).toMatchObject({ firstName: 'Lan', bio: 'hi', school: 'HCMUS', jobTitle: null });
    const copied = profileSnapshot!.photos[0]!;
    expect(copied).toMatchObject({
      photoId: 'p1',
      position: 0,
      moderationStatus: 'APPROVED',
      bucket: 'b',
      copied: true,
    });
    expect(copied.key).toMatch(/^evidence\/[0-9a-f-]{36}\/profile\/p1$/);
    expect(s3.copyObject).toHaveBeenCalledWith('files/u/profile_photo/a.jpg', 'b', copied.key, 'b');
  });

  it('keeps the original key with copied: false when a copy fails (SAF-12)', async () => {
    prisma.photo.findMany.mockResolvedValue([buildPhoto({ id: 'p1', storageKey: 'orig.jpg', bucket: 'b' })]);
    s3.copyObject.mockRejectedValue(new Error('denied'));
    const { profileSnapshot } = await service.snapshot(TARGET, null);
    expect(profileSnapshot!.photos[0]).toMatchObject({ key: 'orig.jpg', bucket: 'b', copied: false });
  });

  it('has no profile snapshot when the member row is gone', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.snapshot(TARGET, null)).resolves.toEqual({
      profileSnapshot: null,
      chatSnapshot: null,
    });
  });

  it('keeps the last 50 messages oldest first, with photo and voice copies (SAF-12, CHA-82, CHA-93)', async () => {
    const newer = buildMessage({
      id: 'm2',
      conversationId: 'c1',
      photoKey: 'chat/p.jpg',
      photoBucket: 'b',
      kind: 'PHOTO',
      text: null,
    });
    const older = buildMessage({
      id: 'm1',
      conversationId: 'c1',
      voiceKey: 'chat/v.m4a',
      voiceBucket: 'b',
      unsentAt: new Date('2026-01-01T00:00:00Z'),
    });
    prisma.message.findMany.mockResolvedValue([newer, older]);

    const { chatSnapshot } = await service.snapshot(TARGET, 'c1');

    expect(prisma.message.findMany).toHaveBeenCalledWith({
      where: { conversationId: 'c1' },
      orderBy: { id: 'desc' },
      take: 50,
    });
    expect(chatSnapshot!.purged).toBe(false);
    expect(chatSnapshot!.messages.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(chatSnapshot!.messages[0]!).toMatchObject({
      photo: null,
      unsentAt: '2026-01-01T00:00:00.000Z',
      voice: { copied: true },
    });
    expect(chatSnapshot!.messages[0]!.voice!.key).toMatch(/\/chat\/m1-voice$/);
    expect(chatSnapshot!.messages[1]!.photo!.key).toMatch(/^evidence\/.+\/chat\/m2$/);
  });

  it('marks an already purged conversation and files it without messages (SAF-13)', async () => {
    prisma.conversation.count.mockResolvedValue(0);
    const { chatSnapshot } = await service.snapshot(TARGET, 'gone');
    expect(chatSnapshot).toEqual({ conversationId: 'gone', purged: true, messages: [] });
  });

  it('toCreateData leaves an absent part undefined', () => {
    expect(service.toCreateData('r1', { profileSnapshot: null, chatSnapshot: null })).toEqual({
      reportId: 'r1',
      profileSnapshot: undefined,
      chatSnapshot: undefined,
    });
  });
});
