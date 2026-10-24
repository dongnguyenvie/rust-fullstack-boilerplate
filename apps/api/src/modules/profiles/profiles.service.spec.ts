import { ErrorCode, MemberStatus, PaidFeature, ProfileErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { PhotosService, ProfileVideosService } from '@modules/photos';
import { ENTITLEMENT_SERVICE } from '@core/entitlements/entitlement.port';
import { PassportService } from '@modules/users';
import {
  buildPhoto,
  buildProfile,
  buildUser,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { BLOCK_CHECKER } from './block.checker';
import { displayDistanceKm, ProfilesService } from './profiles.service';
import { MyProfileService } from './services/my-profile.service';
import { SpotifyService } from './spotify/spotify.service';

const HCMC = { lat: 10.7769, lng: 106.7009 };
const HANOI = { lat: 21.0285, lng: 105.8542 };

describe('ProfilesService', () => {
  let prisma: PrismaMock;
  let service: ProfilesService;
  let myProfiles: MyProfileService;
  const entitled = new Set<string>();
  const blocked = new Set<string>();
  const passports = new Map<
    string,
    { id: string; name: string; countryCode: string; lat: number; lng: number }
  >();
  const photos = { visiblePhotos: jest.fn() };
  const videos = { visibleVideos: jest.fn() };
  const spotify = { publicSpotify: jest.fn() };
  const blocks = { blockedAmong: jest.fn() };
  const entitlements = { has: jest.fn() };
  const passport = { applied: jest.fn() };
  const me = buildUser({ id: 'me' });

  beforeEach(async () => {
    prisma = createPrismaMock();
    entitled.clear();
    blocked.clear();
    passports.clear();
    prisma.user.findUnique.mockResolvedValue(me);
    prisma.profile.findUnique.mockResolvedValue(null);
    prisma.profilePrompt.findMany.mockResolvedValue([]);
    prisma.discoveryPreference.findUnique.mockResolvedValue(null);
    photos.visiblePhotos.mockResolvedValue(new Map());
    videos.visibleVideos.mockResolvedValue(new Map());
    spotify.publicSpotify.mockResolvedValue(new Map());
    blocks.blockedAmong.mockImplementation(
      async (_: string, ids: string[]) => new Set(ids.filter((id) => blocked.has(id))),
    );
    entitlements.has.mockImplementation(async (userId: string, feature: string) =>
      entitled.has(`${userId}:${feature}`),
    );
    passport.applied.mockImplementation(async () => passports);

    const module = await createTestingModule(
      [ProfilesService, MyProfileService],
      [
        { token: PrismaService, useValue: prisma },
        { token: PhotosService, useValue: photos },
        { token: ProfileVideosService, useValue: videos },
        { token: SpotifyService, useValue: spotify },
        { token: BLOCK_CHECKER, useValue: blocks },
        { token: ENTITLEMENT_SERVICE, useValue: entitlements },
        { token: PassportService, useValue: passport },
      ],
    );
    service = module.get(ProfilesService);
    myProfiles = module.get(MyProfileService);
  });

  afterEach(useRealClock);

  describe('myProfile', () => {
    it('returns the defaults when no profile row exists yet', async () => {
      const profile = await myProfiles.myProfile('me');
      expect(profile).toMatchObject({
        bio: null,
        interests: [],
        prompts: [],
        showGender: true,
        showRecentlyActive: true,
        hideAge: false,
        hideDistance: false,
        incognito: false,
        paused: false,
        pausedAt: null,
        canHideAgeDistance: false,
        canGoIncognito: false,
      });
    });

    it('reports a paused member with the pause time (PRO-60)', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'me', status: MemberStatus.PAUSED }));
      prisma.profile.findUnique.mockResolvedValue(buildProfile({ userId: 'me', pausedAt: TEST_NOW }));
      await expect(myProfiles.myProfile('me')).resolves.toMatchObject({ paused: true, pausedAt: TEST_NOW });
    });

    it('refuses a missing or deleted member with NOT_FOUND', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(myProfiles.myProfile('me')).rejects.toMatchObject({ code: ProfileErrorCode.NOT_FOUND });
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ status: MemberStatus.DELETED }));
      await expect(myProfiles.myProfile('me')).rejects.toMatchObject({ code: ProfileErrorCode.NOT_FOUND });
    });
  });

  describe('updateProfile', () => {
    const saved = () => prisma.profile.upsert.mock.calls[0]?.[0];

    it('saves only the fields sent, trimmed and with whitespace runs collapsed (PRO-38a)', async () => {
      await myProfiles.updateProfile('me', { bio: '  Hello   there \n\n\n\nfriend  ', heightCm: 170 });
      expect(saved()?.update).toEqual({ bio: 'Hello there\n\nfriend', heightCm: 170 });
    });

    it('clears a text field sent as an empty string or null', async () => {
      await myProfiles.updateProfile('me', { bio: '   ', school: null });
      expect(saved()?.update).toEqual({ bio: null, school: null });
    });

    it.each([
      ['bio', 501, 500],
      ['jobTitle', 51, 50],
      ['company', 51, 50],
      ['school', 81, 80],
    ] as const)(
      'PRO-30..34: %s longer than the limit is INVALID_PROFILE_FIELD and nothing is stored',
      async (field, length, max) => {
        await expect(
          myProfiles.updateProfile('me', { [field]: 'a'.repeat(length), heightCm: 170 }),
        ).rejects.toMatchObject({
          code: ProfileErrorCode.INVALID_PROFILE_FIELD,
          response: expect.objectContaining({ field, max }),
        });
        expect(prisma.$transaction).not.toHaveBeenCalled();
      },
    );

    it('counts characters, not UTF-16 units, against the limit (PRO-30)', async () => {
      await myProfiles.updateProfile('me', { bio: '😀'.repeat(500) });
      expect(saved()?.update).toEqual({ bio: '😀'.repeat(500) });
    });

    it('PRO-74: contact info in a text field is TEXT_CONTACT_INFO with the field and rule, nothing saved', async () => {
      await expect(myProfiles.updateProfile('me', { bio: 'call me 0901.234.567' })).rejects.toMatchObject({
        code: ErrorCode.TEXT_CONTACT_INFO,
        field: 'bio',
        rule: 'PHONE',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([119, 221])('PRO-35: height %i cm is INVALID_PROFILE_FIELD', async (heightCm) => {
      await expect(myProfiles.updateProfile('me', { heightCm })).rejects.toMatchObject({
        code: ProfileErrorCode.INVALID_PROFILE_FIELD,
        response: expect.objectContaining({ field: 'heightCm' }),
      });
    });

    it('PRO-35: accepts the bounds and null', async () => {
      await myProfiles.updateProfile('me', { heightCm: 120 });
      await myProfiles.updateProfile('me', { heightCm: 220 });
      await myProfiles.updateProfile('me', { heightCm: null });
      expect(prisma.profile.upsert.mock.calls.map((c) => c[0].update.heightCm)).toEqual([120, 220, null]);
    });

    it('PRO-37: stores interest keys lower-cased and de-duplicated', async () => {
      await myProfiles.updateProfile('me', { interests: [' Travel', 'travel', 'hiking'] });
      expect(saved()?.update).toEqual({ interests: ['travel', 'hiking'] });
    });

    it('PRO-37: an unknown interest key is INVALID_INTEREST', async () => {
      await expect(
        myProfiles.updateProfile('me', { interests: ['travel', 'skydiving-on-mars'] }),
      ).rejects.toMatchObject({
        code: ProfileErrorCode.INVALID_INTEREST,
        response: expect.objectContaining({ keys: ['skydiving-on-mars'] }),
      });
    });

    it('PRO-31: more than 5 interests is INVALID_INTEREST', async () => {
      const six = ['travel', 'hiking', 'camping', 'beach', 'gym', 'running'];
      await expect(myProfiles.updateProfile('me', { interests: six })).rejects.toMatchObject({
        code: ProfileErrorCode.INVALID_INTEREST,
        response: expect.objectContaining({ max: 5 }),
      });
    });

    it('PRO-83: lifestyle values are saved and null clears them', async () => {
      await myProfiles.updateProfile('me', { smoking: 'NEVER' as never, religion: null });
      expect(saved()?.update).toEqual({ smoking: 'NEVER', religion: null });
    });

    it('stores nothing when no field was sent', async () => {
      await myProfiles.updateProfile('me', {});
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('DIS-85: turning hideDistance on without HIDE_AGE_DISTANCE is ENTITLEMENT_REQUIRED', async () => {
      await expect(myProfiles.updateProfile('me', { hideDistance: true })).rejects.toMatchObject({
        code: ProfileErrorCode.ENTITLEMENT_REQUIRED,
        response: expect.objectContaining({ entitlement: PaidFeature.HIDE_AGE_DISTANCE }),
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('DIS-85: an entitled member can turn hideAge and hideDistance on', async () => {
      entitled.add(`me:${PaidFeature.HIDE_AGE_DISTANCE}`);
      await myProfiles.updateProfile('me', { hideAge: true, hideDistance: true });
      expect(saved()?.update).toEqual({ hideAge: true, hideDistance: true });
    });

    it('DIS-85: turning a flag off, or re-sending a stored value, needs no entitlement', async () => {
      prisma.profile.findUnique.mockResolvedValue(buildProfile({ userId: 'me', hideDistance: true }));
      await myProfiles.updateProfile('me', { hideDistance: true, hideAge: false });
      expect(saved()?.update).toEqual({ hideDistance: true, hideAge: false });
    });

    it('DIS-90: turning incognito on without INCOGNITO is ENTITLEMENT_REQUIRED; off is always allowed', async () => {
      await expect(myProfiles.updateProfile('me', { incognito: true })).rejects.toMatchObject({
        code: ProfileErrorCode.ENTITLEMENT_REQUIRED,
        response: expect.objectContaining({ entitlement: PaidFeature.INCOGNITO }),
      });
      await myProfiles.updateProfile('me', { incognito: false });
      expect(saved()?.update).toEqual({ incognito: false });
    });

    describe('prompts', () => {
      it('PRO-142: replaces the whole list in the order given', async () => {
        await myProfiles.updateProfile('me', {
          prompts: [
            { key: 'green_flag', answer: ' Kindness ' },
            { key: 'perfect_sunday', answer: 'Coffee\n\n\nand a book' },
          ],
        });
        expect(prisma.profilePrompt.deleteMany).toHaveBeenCalledWith({ where: { userId: 'me' } });
        expect(prisma.profilePrompt.createMany).toHaveBeenCalledWith({
          data: [
            { userId: 'me', promptKey: 'green_flag', answer: 'Kindness', position: 0 },
            { userId: 'me', promptKey: 'perfect_sunday', answer: 'Coffee\nand a book', position: 1 },
          ],
        });
      });

      it('PRO-142: an empty list clears the prompts', async () => {
        await myProfiles.updateProfile('me', { prompts: [] });
        expect(prisma.profilePrompt.deleteMany).toHaveBeenCalled();
        expect(prisma.profilePrompt.createMany).not.toHaveBeenCalled();
      });

      it('PRO-141: more than 3 answers is INVALID_PROMPT', async () => {
        const prompts = ['green_flag', 'perfect_sunday', 'dealbreaker', 'first_date'].map((key) => ({
          key,
          answer: 'x',
        }));
        await expect(myProfiles.updateProfile('me', { prompts })).rejects.toMatchObject({
          code: ProfileErrorCode.INVALID_PROMPT,
        });
      });

      it('PRO-142: a repeated or unknown key is INVALID_PROMPT', async () => {
        await expect(
          myProfiles.updateProfile('me', {
            prompts: [
              { key: 'green_flag', answer: 'a' },
              { key: 'green_flag', answer: 'b' },
            ],
          }),
        ).rejects.toMatchObject({ code: ProfileErrorCode.INVALID_PROMPT });
        await expect(
          myProfiles.updateProfile('me', { prompts: [{ key: 'no_such_prompt', answer: 'a' }] }),
        ).rejects.toMatchObject({
          code: ProfileErrorCode.INVALID_PROMPT,
          response: expect.objectContaining({ keys: ['no_such_prompt'] }),
        });
      });

      it('PRO-140: a key no longer in the picker stays valid for a profile that already answered it', async () => {
        prisma.profilePrompt.findMany.mockResolvedValueOnce([{ promptKey: 'old_prompt' }] as never);
        await myProfiles.updateProfile('me', { prompts: [{ key: 'old_prompt', answer: 'still here' }] });
        expect(prisma.profilePrompt.createMany).toHaveBeenCalledWith({
          data: [{ userId: 'me', promptKey: 'old_prompt', answer: 'still here', position: 0 }],
        });
      });

      it.each([
        ['empty', '   '],
        ['longer than 150 characters', 'a'.repeat(151)],
      ])('PRO-141: an answer that is %s is INVALID_PROFILE_FIELD on prompts.<index>', async (_, answer) => {
        await expect(
          myProfiles.updateProfile('me', {
            prompts: [
              { key: 'green_flag', answer: 'ok' },
              { key: 'dealbreaker', answer },
            ],
          }),
        ).rejects.toMatchObject({
          code: ProfileErrorCode.INVALID_PROFILE_FIELD,
          response: expect.objectContaining({ field: 'prompts.1', max: 150 }),
        });
      });

      it('PRO-141: contact info in an answer is TEXT_CONTACT_INFO on prompts.<index>', async () => {
        await expect(
          myProfiles.updateProfile('me', {
            prompts: [{ key: 'green_flag', answer: 'find me at example.com' }],
          }),
        ).rejects.toMatchObject({ code: ErrorCode.TEXT_CONTACT_INFO, field: 'prompts.0', rule: 'LINK' });
      });
    });
  });

  describe('discovery settings', () => {
    it('PRO-50..53: the defaults are 80 km, own age ± 5 and widen on', async () => {
      useFixedClock('2026-03-15T09:00:00.000Z');
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ birthday: new Date('1996-01-10T00:00:00.000Z'), interestedIn: ['MAN'] }),
      );
      await expect(service.myDiscoverySettings('me')).resolves.toEqual({
        maxDistanceKm: 80,
        ageMin: 25,
        ageMax: 35,
        widenWhenEmpty: true,
        showGenders: ['MAN'],
      });
    });

    it('PRO-51: the default range is clamped to 18–80, and is the full range without a birthday', async () => {
      useFixedClock('2026-03-15T09:00:00.000Z');
      prisma.user.findUnique.mockResolvedValueOnce(
        buildUser({ birthday: new Date('2007-01-01T00:00:00.000Z') }),
      );
      await expect(service.myDiscoverySettings('me')).resolves.toMatchObject({ ageMin: 18, ageMax: 24 });
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ birthday: null }));
      await expect(service.myDiscoverySettings('me')).resolves.toMatchObject({ ageMin: 18, ageMax: 80 });
    });

    it.each([1, 161])('PRO-50: max distance %i km is INVALID_DISTANCE', async (maxDistanceKm) => {
      await expect(service.updateDiscoverySettings('me', { maxDistanceKm })).rejects.toMatchObject({
        code: ProfileErrorCode.INVALID_DISTANCE,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([
      [17, 30],
      [25, 81],
      [40, 30],
    ])('PRO-51: age range %i–%i is INVALID_AGE_RANGE', async (ageMin, ageMax) => {
      await expect(service.updateDiscoverySettings('me', { ageMin, ageMax })).rejects.toMatchObject({
        code: ProfileErrorCode.INVALID_AGE_RANGE,
      });
    });

    it('PRO-51: a partial update is checked against the stored values', async () => {
      prisma.discoveryPreference.findUnique.mockResolvedValue({
        userId: 'me',
        maxDistanceKm: 50,
        ageMin: 30,
        ageMax: 40,
        widenWhenEmpty: false,
      } as never);
      await expect(service.updateDiscoverySettings('me', { ageMax: 29 })).rejects.toMatchObject({
        code: ProfileErrorCode.INVALID_AGE_RANGE,
      });
    });

    it('PRO-52: saves the settings and the de-duplicated genders on the user row', async () => {
      await service.updateDiscoverySettings('me', {
        maxDistanceKm: 2,
        ageMin: 18,
        ageMax: 80,
        showGenders: ['MAN', 'MAN', 'WOMAN'] as never,
      });
      expect(prisma.discoveryPreference.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { maxDistanceKm: 2, ageMin: 18, ageMax: 80, widenWhenEmpty: true },
        }),
      );
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'me' },
        data: { interestedIn: ['MAN', 'WOMAN'] },
      });
    });
  });

  describe('pause', () => {
    it('PRO-60: moves an active member to PAUSED and stamps pausedAt', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      await myProfiles.pauseProfile('me');
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'me', status: MemberStatus.ACTIVE },
        data: { status: MemberStatus.PAUSED },
      });
      expect(prisma.profile.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'me' } }),
      );
    });

    it('PRO-60: pausing a paused member is a no-op', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.PAUSED }));
      await expect(myProfiles.pauseProfile('me')).resolves.toMatchObject({ paused: true });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('PRO-60: an onboarding member is ONBOARDING_REQUIRED, any other status PAUSE_NOT_ALLOWED', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ status: MemberStatus.ONBOARDING }));
      await expect(myProfiles.pauseProfile('me')).rejects.toMatchObject({
        code: ProfileErrorCode.ONBOARDING_REQUIRED,
      });
      for (const status of [MemberStatus.HIDDEN, MemberStatus.SUSPENDED, MemberStatus.BANNED]) {
        prisma.user.findUnique.mockResolvedValueOnce(buildUser({ status }));
        await expect(myProfiles.pauseProfile('me')).rejects.toMatchObject({
          code: ProfileErrorCode.PAUSE_NOT_ALLOWED,
        });
      }
    });

    it('PRO-60: a status change racing the pause is PAUSE_NOT_ALLOWED', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      await expect(myProfiles.pauseProfile('me')).rejects.toMatchObject({
        code: ProfileErrorCode.PAUSE_NOT_ALLOWED,
      });
      expect(prisma.profile.upsert).not.toHaveBeenCalled();
    });

    it('PRO-63: resume moves a paused member back to ACTIVE and clears pausedAt', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.PAUSED }));
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      await myProfiles.resumeProfile('me');
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'me', status: MemberStatus.PAUSED },
        data: { status: MemberStatus.ACTIVE },
      });
      expect(prisma.profile.updateMany).toHaveBeenCalledWith({
        where: { userId: 'me' },
        data: { pausedAt: null },
      });
    });

    it('PRO-63: resuming an active member is a no-op; other statuses are refused', async () => {
      await myProfiles.resumeProfile('me');
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ status: MemberStatus.SUSPENDED }));
      await expect(myProfiles.resumeProfile('me')).rejects.toMatchObject({
        code: ProfileErrorCode.PAUSE_NOT_ALLOWED,
      });
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ status: MemberStatus.ONBOARDING }));
      await expect(myProfiles.resumeProfile('me')).rejects.toMatchObject({
        code: ProfileErrorCode.ONBOARDING_REQUIRED,
      });
    });

    it('PRO-63: a status change racing the resume is PAUSE_NOT_ALLOWED', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.PAUSED }));
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      await expect(myProfiles.resumeProfile('me')).rejects.toMatchObject({
        code: ProfileErrorCode.PAUSE_NOT_ALLOWED,
      });
    });
  });

  describe('publicProfiles', () => {
    const viewer = buildUser({ id: 'viewer', ...HCMC });
    const other = buildUser({
      id: 'other',
      ...HANOI,
      birthday: new Date('1996-01-10T00:00:00.000Z'),
      lastActiveAt: TEST_NOW,
    });

    beforeEach(() => {
      useFixedClock(TEST_NOW);
      prisma.user.findUnique.mockResolvedValue(viewer);
      prisma.user.findMany.mockResolvedValue([other]);
      prisma.profile.findMany.mockResolvedValue([buildProfile({ userId: 'other' })]);
    });

    const card = async () => (await service.publicProfiles('viewer', ['other'])).get('other');

    it('builds the card with age, distance and approved photos (PRO-11, PRO-25)', async () => {
      const photo = { id: 'p1' };
      photos.visiblePhotos.mockResolvedValue(new Map([['other', [photo]]]));
      await expect(card()).resolves.toMatchObject({
        userId: 'other',
        firstName: 'Test',
        age: 30,
        distanceKm: displayDistanceKm(HCMC.lat, HCMC.lng, HANOI.lat, HANOI.lng),
        photos: [photo],
        recentlyActive: true,
        gender: 'WOMAN',
        verified: false,
      });
    });

    it('asks only for visible statuses (paused and hidden members stay openable)', async () => {
      await card();
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: ['other'] },
            status: { in: [MemberStatus.ACTIVE, MemberStatus.PAUSED, MemberStatus.HIDDEN] },
          },
        }),
      );
    });

    it('P2.1: leaves out a member in a blocked pair with the viewer', async () => {
      blocked.add('other');
      await expect(card()).resolves.toBeUndefined();
    });

    it('returns an empty map for no ids without a query', async () => {
      await expect(service.publicProfiles('viewer', [])).resolves.toEqual(new Map());
      expect(prisma.user.findMany).not.toHaveBeenCalled();
    });

    it('DIS-86: hideDistance with the entitlement gives distanceKm null to every viewer; age stays', async () => {
      prisma.profile.findMany.mockResolvedValue([buildProfile({ userId: 'other', hideDistance: true })]);
      entitled.add(`other:${PaidFeature.HIDE_AGE_DISTANCE}`);
      await expect(card()).resolves.toMatchObject({ distanceKm: null, age: 30 });
    });

    it('DIS-86: hideAge with the entitlement gives age null; distance stays', async () => {
      prisma.profile.findMany.mockResolvedValue([buildProfile({ userId: 'other', hideAge: true })]);
      entitled.add(`other:${PaidFeature.HIDE_AGE_DISTANCE}`);
      const result = await card();
      expect(result?.age).toBeNull();
      expect(result?.distanceKm).toBeGreaterThan(0);
    });

    it('DIS-87: a stored flag stops applying once the plan lapses', async () => {
      prisma.profile.findMany.mockResolvedValue([
        buildProfile({ userId: 'other', hideAge: true, hideDistance: true }),
      ]);
      const result = await card();
      expect(result?.age).toBe(30);
      expect(result?.distanceKm).toBeGreaterThan(0);
    });

    it("DIS-86: the viewer's own hide flag does not hide anyone else's distance", async () => {
      prisma.profile.findMany.mockResolvedValue([
        buildProfile({ userId: 'other' }),
        buildProfile({ userId: 'viewer', hideDistance: true }),
      ]);
      entitled.add(`viewer:${PaidFeature.HIDE_AGE_DISTANCE}`);
      expect((await card())?.distanceKm).toBeGreaterThan(0);
    });

    it('DIS-114: a travelling member shows the passport city and never a distance', async () => {
      passports.set('other', { id: 'place-1', name: 'Da Nang', countryCode: 'VN', lat: 16.05, lng: 108.2 });
      await expect(card()).resolves.toMatchObject({
        distanceKm: null,
        passportPlace: expect.objectContaining({ id: 'place-1', name: 'Da Nang', countryCode: 'VN' }),
      });
    });

    it('DIS-113: a passporting viewer measures from the passport city', async () => {
      passports.set('viewer', { id: 'hn', name: 'Ha Noi', countryCode: 'VN', ...HANOI });
      expect((await card())?.distanceKm).toBe(1);
    });

    it('gives no distance when either side has no location', async () => {
      prisma.user.findMany.mockResolvedValue([{ ...other, lat: null, lng: null }]);
      expect((await card())?.distanceKm).toBeNull();
    });

    it('DIS-82: a viewer who hides their own dot sees nobody as recently active', async () => {
      prisma.profile.findMany.mockResolvedValue([
        buildProfile({ userId: 'other' }),
        buildProfile({ userId: 'viewer', showRecentlyActive: false }),
      ]);
      expect((await card())?.recentlyActive).toBe(false);
    });

    it('DIS-81: activity older than 24 h is not recent', async () => {
      prisma.user.findMany.mockResolvedValue([
        { ...other, lastActiveAt: new Date(TEST_NOW.getTime() - 25 * 3600 * 1000) },
      ]);
      expect((await card())?.recentlyActive).toBe(false);
    });

    it('PRO-5: showGender off hides the gender', async () => {
      prisma.profile.findMany.mockResolvedValue([buildProfile({ userId: 'other', showGender: false })]);
      expect((await card())?.gender).toBeNull();
    });

    it('PRO-131: the badge holds only while the main photo is one of the verified photos', async () => {
      const main = buildPhoto({ id: 'main' });
      photos.visiblePhotos.mockResolvedValue(new Map([['other', [main]]]));
      prisma.profile.findMany.mockResolvedValue([
        buildProfile({ userId: 'other', verifiedAt: TEST_NOW, verifiedPhotoIds: ['main'] }),
      ]);
      expect((await card())?.verified).toBe(true);
      prisma.profile.findMany.mockResolvedValue([
        buildProfile({ userId: 'other', verifiedAt: TEST_NOW, verifiedPhotoIds: ['older'] }),
      ]);
      expect((await card())?.verified).toBe(false);
    });

    it('publicProfile is NOT_FOUND for a member the viewer may not see', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      await expect(service.publicProfile('viewer', 'other')).rejects.toMatchObject({
        code: ProfileErrorCode.NOT_FOUND,
      });
    });
  });

  describe('lifecycle events', () => {
    it('PRO-51: onboarding stores the default discovery settings once', async () => {
      useFixedClock('2026-03-15T09:00:00.000Z');
      prisma.user.findUnique.mockResolvedValue(buildUser({ birthday: new Date('1996-01-10T00:00:00.000Z') }));
      await service.onOnboarded({ userId: 'me' } as never);
      expect(prisma.discoveryPreference.upsert).toHaveBeenCalledWith({
        where: { userId: 'me' },
        create: { userId: 'me', maxDistanceKm: 80, ageMin: 25, ageMax: 35, widenWhenEmpty: true },
        update: {},
      });
    });

    it('ACC-61: the purge deletes profile, prompts and settings, and never throws', async () => {
      await service.onPurged({ userId: 'me' } as never);
      expect(prisma.profile.deleteMany).toHaveBeenCalledWith({ where: { userId: 'me' } });
      expect(prisma.profilePrompt.deleteMany).toHaveBeenCalledWith({ where: { userId: 'me' } });
      expect(prisma.discoveryPreference.deleteMany).toHaveBeenCalledWith({ where: { userId: 'me' } });
      prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
      await expect(service.onPurged({ userId: 'me' } as never)).resolves.toBeUndefined();
    });
  });
});

describe('displayDistanceKm', () => {
  it('PRO-11: rounds up to whole km with a minimum of 1', () => {
    expect(displayDistanceKm(HCMC.lat, HCMC.lng, HCMC.lat, HCMC.lng)).toBe(1);
    expect(displayDistanceKm(0, 0, 0, 0.01)).toBe(2);
    const km = displayDistanceKm(HCMC.lat, HCMC.lng, HANOI.lat, HANOI.lng);
    expect(km).toBeGreaterThan(1130);
    expect(km).toBeLessThan(1150);
  });
});
