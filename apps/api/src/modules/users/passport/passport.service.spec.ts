import { Logger } from '@nestjs/common';
import { Locale, MemberStatus, PaidFeature, UserErrorCode } from '@repo/core';
import { createPrismaMock, useFixedClock, useRealClock, type PrismaMock } from '@test/index';
import { PLACE_SEARCH_MAX } from './dtos/passport.dto';
import { BundledCitiesGeocodingProvider } from './geocoding';
import {
  PASSPORT_CHANGE_WINDOW_S,
  PASSPORT_CHANGES_PER_DAY,
  PASSPORT_RECENT_MAX,
} from './passport.constants';
import { PassportService } from './passport.service';

const HANOI = { id: 'vn-ha-noi', name: 'Hà Nội', countryCode: 'VN', countryName: 'Vietnam' };

describe('PassportService', () => {
  let prisma: PrismaMock;
  let geocoding: BundledCitiesGeocodingProvider;
  let entitlements: { has: jest.Mock };
  let rateLimiter: { consume: jest.Mock; retryAfter: jest.Mock };
  let service: PassportService;
  let clock: ReturnType<typeof useFixedClock>;

  beforeAll(() => Logger.overrideLogger(false));

  beforeEach(() => {
    clock = useFixedClock();
    prisma = createPrismaMock();
    geocoding = new BundledCitiesGeocodingProvider();
    entitlements = { has: jest.fn(async () => true) };
    rateLimiter = { consume: jest.fn(async () => true), retryAfter: jest.fn(async () => 3600) };
    prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE, locale: Locale.EN } as never);
    prisma.passport.findUnique.mockResolvedValue(null);
    prisma.passportRecent.findMany.mockResolvedValue([]);
    service = new PassportService(prisma, geocoding, entitlements as never, rateLimiter as never);
  });

  afterEach(useRealClock);

  describe('set', () => {
    it('DIS-111: sets a catalog city by id, records it in recents and returns the status', async () => {
      prisma.passport.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ userId: 'u1', placeId: 'vn-ha-noi', setAt: clock.now() } as never);
      prisma.passportRecent.findMany.mockResolvedValue([
        { placeId: 'vn-ha-noi', usedAt: clock.now() },
      ] as never);

      const status = await service.set('u1', { placeId: 'vn-ha-noi' });

      const location = { placeId: 'vn-ha-noi', lat: 21.0285, lng: 105.8542, setAt: clock.now() };
      expect(prisma.passport.upsert).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        create: { userId: 'u1', ...location },
        update: location,
      });
      expect(prisma.passportRecent.upsert).toHaveBeenCalledWith({
        where: { userId_placeId: { userId: 'u1', placeId: 'vn-ha-noi' } },
        create: { userId: 'u1', placeId: 'vn-ha-noi', usedAt: clock.now() },
        update: { usedAt: clock.now() },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(status).toEqual({ active: HANOI, setAt: clock.now(), recent: [HANOI], canUsePassport: true });
    });

    it('DIS-112: keeps only the last 5 distinct places', async () => {
      prisma.passportRecent.findMany.mockResolvedValue([
        { placeId: 'vn-ha-noi' },
        { placeId: 'vn-da-nang' },
      ] as never);
      await service.set('u1', { placeId: 'vn-ha-noi' });
      expect(prisma.passportRecent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'u1' },
          orderBy: { usedAt: 'desc' },
          take: PASSPORT_RECENT_MAX,
        }),
      );
      expect(prisma.passportRecent.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'u1', placeId: { notIn: ['vn-ha-noi', 'vn-da-nang'] } },
      });
    });

    it('DIS-111: a point snaps to the nearest catalog city within 100 km', async () => {
      await service.set('u1', { lat: 21.1, lng: 105.9 });
      expect(prisma.passport.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ placeId: 'vn-ha-noi', lat: 21.0285, lng: 105.8542 }),
        }),
      );
    });

    it('DIS-111: setting the place already active is a no-op and does not count against the limit (DIS-118)', async () => {
      prisma.passport.findUnique.mockResolvedValue({
        userId: 'u1',
        placeId: 'vn-ha-noi',
        setAt: clock.now(),
      } as never);
      await service.set('u1', { placeId: 'vn-ha-noi' });
      expect(rateLimiter.consume).not.toHaveBeenCalled();
      expect(prisma.passport.upsert).not.toHaveBeenCalled();
    });

    it('DIS-111: allowed while paused', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.PAUSED, locale: Locale.EN } as never);
      await expect(service.set('u1', { placeId: 'vn-ha-noi' })).resolves.toBeDefined();
      expect(prisma.passport.upsert).toHaveBeenCalled();
    });

    it.each([
      null,
      MemberStatus.ONBOARDING,
      MemberStatus.HIDDEN,
      MemberStatus.SUSPENDED,
      MemberStatus.DELETED,
    ])('DIS-111: ONBOARDING_REQUIRED when the member is %s', async (status) => {
      prisma.user.findUnique.mockResolvedValue(status ? ({ status } as never) : null);
      await expect(service.set('u1', { placeId: 'vn-ha-noi' })).rejects.toMatchObject({
        code: UserErrorCode.ONBOARDING_REQUIRED,
      });
      expect(entitlements.has).not.toHaveBeenCalled();
    });

    it('DIS-111, DIS-115: ENTITLEMENT_REQUIRED without PASSPORT, checked before the place', async () => {
      entitlements.has.mockResolvedValue(false);
      await expect(service.set('u1', { placeId: 'nowhere' })).rejects.toMatchObject({
        code: UserErrorCode.ENTITLEMENT_REQUIRED,
      });
      expect(entitlements.has).toHaveBeenCalledWith('u1', PaidFeature.PASSPORT);
      expect(prisma.passport.upsert).not.toHaveBeenCalled();
    });

    it.each([
      ['an unknown place id', { placeId: 'xx-atlantis' }],
      ['no place and no point', {}],
      ['a latitude out of range', { lat: 91, lng: 0 }],
      ['a longitude out of range', { lat: 0, lng: 181 }],
      ['a non-finite coordinate', { lat: Number.NaN, lng: 105 }],
      ['only one coordinate', { lat: 21 }],
      ['no city within 100 km (mid-Pacific)', { lat: 0, lng: -150 }],
    ])('DIS-111: PLACE_NOT_FOUND for %s, before the rate limit', async (_label, input) => {
      await expect(service.set('u1', input)).rejects.toMatchObject({ code: UserErrorCode.PLACE_NOT_FOUND });
      expect(rateLimiter.consume).not.toHaveBeenCalled();
      expect(prisma.passport.upsert).not.toHaveBeenCalled();
    });

    it('DIS-118: counts real moves, 10 per 24 h window per member', async () => {
      await service.set('u1', { placeId: 'vn-ha-noi' });
      expect(rateLimiter.consume).toHaveBeenCalledWith(
        'passport:changes:u1',
        PASSPORT_CHANGES_PER_DAY,
        PASSPORT_CHANGE_WINDOW_S,
      );
    });

    it('DIS-118: RATE_LIMITED with retryAfterSeconds on the 11th change', async () => {
      rateLimiter.consume.mockResolvedValue(false);
      await expect(service.set('u1', { placeId: 'vn-ha-noi' })).rejects.toMatchObject({
        code: UserErrorCode.RATE_LIMITED,
        response: expect.objectContaining({ retryAfterSeconds: 3600 }),
      });
      expect(rateLimiter.retryAfter).toHaveBeenCalledWith('passport:changes:u1', PASSPORT_CHANGE_WINDOW_S);
      expect(prisma.passport.upsert).not.toHaveBeenCalled();
    });
  });

  describe('clear', () => {
    it('DIS-111: returns the member home, keeps recents, and is never rate limited', async () => {
      prisma.passportRecent.findMany.mockResolvedValue([{ placeId: 'vn-ha-noi' }] as never);
      const status = await service.clear('u1');
      expect(prisma.passport.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      expect(prisma.passportRecent.deleteMany).not.toHaveBeenCalled();
      expect(rateLimiter.consume).not.toHaveBeenCalled();
      expect(status).toEqual({ active: null, setAt: null, recent: [HANOI], canUsePassport: true });
    });

    it('DIS-111: clearing with no passport is allowed without the entitlement', async () => {
      entitlements.has.mockResolvedValue(false);
      await expect(service.clear('u1')).resolves.toMatchObject({ active: null, canUsePassport: false });
    });
  });

  describe('status', () => {
    it('DIS-115: a passport the member is no longer entitled to is cleared on read', async () => {
      entitlements.has.mockResolvedValue(false);
      prisma.passport.findUnique.mockResolvedValue({
        userId: 'u1',
        placeId: 'vn-ha-noi',
        setAt: clock.now(),
      } as never);
      const status = await service.status('u1');
      expect(prisma.passport.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      expect(status).toMatchObject({ active: null, setAt: null, canUsePassport: false });
    });

    it('DIS-112: names countries in the member locale and drops recents no longer in the catalog', async () => {
      prisma.user.findUnique.mockResolvedValue({ locale: Locale.VI } as never);
      prisma.passportRecent.findMany.mockResolvedValue([
        { placeId: 'vn-ha-noi' },
        { placeId: 'xx-gone' },
      ] as never);
      const status = await service.status('u1');
      expect(status.recent).toEqual([{ ...HANOI, countryName: 'Việt Nam' }]);
    });
  });

  describe('searchPlaces', () => {
    it('DIS-110: shorter queries return nothing', async () => {
      expect(await service.searchPlaces('u1', ' h ')).toEqual([]);
    });

    it('DIS-110: finds catalog cities without accents', async () => {
      const [first] = await service.searchPlaces('u1', 'ha noi');
      expect(first).toEqual(HANOI);
    });

    it('DIS-110: caps the page size', async () => {
      const search = jest.spyOn(geocoding, 'search');
      await service.searchPlaces('u1', 'an', 999);
      expect(search).toHaveBeenCalledWith('an', PLACE_SEARCH_MAX);
    });
  });

  describe('applied', () => {
    it('DIS-113, DIS-114: returns the city of each member whose passport applies (stored and entitled)', async () => {
      prisma.passport.findMany.mockResolvedValue([
        { userId: 'a', placeId: 'vn-ha-noi' },
        { userId: 'b', placeId: 'vn-ha-noi' },
      ] as never);
      entitlements.has.mockImplementation(async (userId: string) => userId === 'a');
      const result = await service.applied(['a', 'b', 'a', 'c']);
      expect(prisma.passport.findMany).toHaveBeenCalledWith({ where: { userId: { in: ['a', 'b', 'c'] } } });
      expect([...result.keys()]).toEqual(['a']);
      expect(result.get('a')?.id).toBe('vn-ha-noi');
    });

    it('DIS-113: no members, no query', async () => {
      expect((await service.applied([])).size).toBe(0);
      expect(prisma.passport.findMany).not.toHaveBeenCalled();
    });
  });

  describe('events', () => {
    it('DIS-115: a plan back to Free clears the passport but keeps recents', async () => {
      await service.onSubscriptionEnded({ userId: 'u1' } as never);
      expect(prisma.passport.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      expect(prisma.passportRecent.deleteMany).not.toHaveBeenCalled();
    });

    it('DIS-112, ACC-61: the account purge deletes the passport and its recents', async () => {
      await service.onPurged({ userId: 'u1' });
      expect(prisma.passport.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      expect(prisma.passportRecent.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('listener failures are logged, never thrown', async () => {
      prisma.passport.deleteMany.mockRejectedValue(new Error('db'));
      await expect(service.onSubscriptionEnded({ userId: 'u1' } as never)).resolves.toBeUndefined();
      await expect(service.onPurged({ userId: 'u1' })).resolves.toBeUndefined();
    });
  });
});
