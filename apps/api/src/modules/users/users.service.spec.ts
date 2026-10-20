import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ErrorCode,
  Gender,
  MemberStatus,
  OnboardingStep,
  PhotoModerationStatus,
  UserErrorCode,
} from '@repo/core';
import type { Identity, User } from '@core/prisma';
import { PrismaService } from '@core/prisma/prisma.service';
import { ConsentService } from '@modules/auth/services/consent.service';
import { PhotosService } from '@modules/photos';
import {
  buildPhoto,
  buildUser,
  createConfigFake,
  createEventsSpy,
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { AccountDeletionService } from './services/account-deletion.service';
import { UnderageBlockService } from './services/underage-block.service';
import { USER_EVENTS } from './users.events';
import { UsersService } from './users.service';

const MIN = 60_000;

/** A member mid-onboarding: nothing filled in yet. */
const fresh = (o: Partial<User> = {}) =>
  buildUser({
    status: MemberStatus.ONBOARDING,
    firstName: null,
    birthday: null,
    birthdayConfirmedAt: null,
    gender: null,
    interestedIn: [],
    lat: null,
    lng: null,
    locationUpdatedAt: null,
    onboardingCompletedAt: null,
    ...o,
  });

/** Every step done, not completed yet. */
const ready = (o: Partial<User> = {}) =>
  buildUser({ status: MemberStatus.ONBOARDING, onboardingCompletedAt: null, ...o });

const twoPhotos = () => [buildPhoto(), buildPhoto({ position: 1 })];

describe('UsersService', () => {
  let service: UsersService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  const photos = { myPhotos: jest.fn() };
  const consents = { hasCurrent: jest.fn() };
  const underage = { isBlocked: jest.fn() };
  const deletion = { deleteUnderage: jest.fn() };

  /** The member row every `findUnique` returns from now on. */
  const givenUser = (user: User | null) => prisma.user.findUnique.mockResolvedValue(user as never);

  async function build(config: Record<string, unknown> = {}) {
    prisma = createPrismaMock();
    events = createEventsSpy();
    const module = await createTestingModule(
      [UsersService],
      [
        { token: PrismaService, useValue: prisma },
        { token: PhotosService, useValue: photos },
        { token: ConsentService, useValue: consents },
        { token: UnderageBlockService, useValue: underage },
        { token: AccountDeletionService, useValue: deletion },
        { token: ConfigService, useValue: createConfigFake(config) },
        { token: EventEmitter2, useValue: events },
      ],
    );
    service = module.get(UsersService);
  }

  beforeEach(async () => {
    jest.resetAllMocks();
    photos.myPhotos.mockResolvedValue(twoPhotos());
    consents.hasCurrent.mockResolvedValue(true);
    underage.isBlocked.mockResolvedValue(false);
    useFixedClock();
    await build();
  });

  afterEach(useRealClock);

  describe('me', () => {
    it('PRO-4b: returns the member with onboarding { completed, nextStep }', async () => {
      const user = buildUser({ birthday: new Date('1995-06-01T00:00:00.000Z') });
      givenUser(user);
      const me = await service.me(user.id);
      expect(me).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: 'Test',
        birthday: '1995-06-01',
        status: MemberStatus.ACTIVE,
        onboarding: { completed: true, nextStep: OnboardingStep.DONE },
      });
    });

    it('ACC-152: hides the placeholder email of a phone-only member', async () => {
      const user = buildUser({ email: '+84901234567@phone.invalid', phone: '+84901234567' });
      givenUser(user);
      const me = await service.me(user.id);
      expect(me.email).toBeNull();
      expect(me.phone).toBe('+84901234567');
    });

    it('PRO-4b: a null birthday and locale fall back to null / EN', async () => {
      givenUser(fresh({ locale: null as never }));
      const me = await service.me('u1');
      expect(me.birthday).toBeNull();
      expect(me.locale).toBe('en');
    });

    it('ACC-60: NOT_FOUND for a missing account', async () => {
      givenUser(null);
      await expect(service.me('u1')).rejects.toMatchObject({ code: UserErrorCode.NOT_FOUND });
    });

    it('ACC-60: NOT_FOUND for a deleted account', async () => {
      givenUser(buildUser({ status: MemberStatus.DELETED }));
      await expect(service.me('u1')).rejects.toMatchObject({ code: UserErrorCode.NOT_FOUND });
    });
  });

  describe('nextStep (PRO-1 / PRO-2 order)', () => {
    const cases: [string, Partial<User>, OnboardingStep][] = [
      ['nothing filled', {}, OnboardingStep.NAME],
      ['name only', { firstName: 'An' }, OnboardingStep.BIRTHDAY],
      [
        'birthday confirmed',
        { firstName: 'An', birthday: new Date('1995-01-01'), birthdayConfirmedAt: TEST_NOW },
        OnboardingStep.GENDER,
      ],
      [
        'gender set',
        { firstName: 'An', birthdayConfirmedAt: TEST_NOW, gender: Gender.WOMAN },
        OnboardingStep.INTERESTED_IN,
      ],
    ];

    it.each(cases)('PRO-1: %s → %s', async (_label, fields, step) => {
      givenUser(fresh(fields));
      expect((await service.me('u1')).onboarding).toEqual({ completed: false, nextStep: step });
    });

    it('PRO-1: fewer than PHOTOS_MIN photos → PHOTOS', async () => {
      givenUser(ready());
      photos.myPhotos.mockResolvedValue([buildPhoto()]);
      expect((await service.me('u1')).onboarding.nextStep).toBe(OnboardingStep.PHOTOS);
    });

    it('PRO-1: rejected photos do not count towards PHOTOS_MIN', async () => {
      givenUser(ready());
      photos.myPhotos.mockResolvedValue([
        buildPhoto(),
        buildPhoto({ moderationStatus: PhotoModerationStatus.REJECTED }),
      ]);
      expect((await service.me('u1')).onboarding.nextStep).toBe(OnboardingStep.PHOTOS);
    });

    it('PRO-1: pending photos count towards PHOTOS_MIN', async () => {
      givenUser(ready());
      photos.myPhotos.mockResolvedValue([
        buildPhoto({ moderationStatus: PhotoModerationStatus.PENDING }),
        buildPhoto(),
      ]);
      expect((await service.me('u1')).onboarding.nextStep).toBe(OnboardingStep.DONE);
    });

    it('PRO-1: no location → LOCATION', async () => {
      givenUser(ready({ lat: null, lng: null }));
      expect((await service.me('u1')).onboarding.nextStep).toBe(OnboardingStep.LOCATION);
    });

    it('PRO-1: every step done → DONE, not completed until completeOnboarding', async () => {
      givenUser(ready());
      expect((await service.me('u1')).onboarding).toEqual({
        completed: false,
        nextStep: OnboardingStep.DONE,
      });
    });
  });

  describe('isActiveMember', () => {
    it('PRO-9: true only for ACTIVE members', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ status: MemberStatus.ACTIVE } as never);
      await expect(service.isActiveMember('u1')).resolves.toBe(true);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 'u1' }, select: { status: true } });
    });

    it.each([
      MemberStatus.ONBOARDING,
      MemberStatus.PAUSED,
      MemberStatus.HIDDEN,
      MemberStatus.SUSPENDED,
      MemberStatus.BANNED,
      MemberStatus.DELETED,
    ])('PRO-9: false for %s', async (status) => {
      prisma.user.findUnique.mockResolvedValueOnce({ status } as never);
      await expect(service.isActiveMember('u1')).resolves.toBe(false);
    });

    it('PRO-9: false for a missing member', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.isActiveMember('u1')).resolves.toBe(false);
    });
  });

  describe('updateOnboarding', () => {
    it('PRO-2: saves the given subset; the name is trimmed and spaces collapsed', async () => {
      givenUser(fresh());
      await service.updateOnboarding('u1', {
        firstName: '  Anh   Thư ',
        gender: Gender.WOMAN,
        interestedIn: [Gender.MAN, Gender.MAN],
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { firstName: 'Anh Thư', gender: Gender.WOMAN, interestedIn: [Gender.MAN] },
      });
    });

    it('PRO-2: saves only the fields sent and returns me', async () => {
      givenUser(fresh());
      const me = await service.updateOnboarding('u1', { gender: Gender.MAN });
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { gender: Gender.MAN } });
      expect(me.onboarding.nextStep).toBe(OnboardingStep.NAME);
    });

    it('PRO-2: an empty input writes nothing', async () => {
      givenUser(fresh());
      await service.updateOnboarding('u1', {});
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it("PRO-3: accepts Vietnamese diacritics, '-' and \"'\"", async () => {
      givenUser(fresh());
      await service.updateOnboarding('u1', { firstName: "Đặng-Nguyễn O'Hara" });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { firstName: "Đặng-Nguyễn O'Hara" },
      });
    });

    it('PRO-3: 30 characters is the maximum', async () => {
      givenUser(fresh());
      await service.updateOnboarding('u1', { firstName: 'a'.repeat(30) });
      expect(prisma.user.update).toHaveBeenCalled();
    });

    it.each([
      ['empty after trimming', '   '],
      ['longer than 30 characters', 'a'.repeat(31)],
      ['digits', 'Anna2'],
      ['punctuation', 'Anna!'],
      ['starting with a dash', '-Anna'],
    ])('PRO-3: INVALID_FIRST_NAME when %s', async (_label, firstName) => {
      givenUser(fresh());
      await expect(service.updateOnboarding('u1', { firstName })).rejects.toMatchObject({
        code: UserErrorCode.INVALID_FIRST_NAME,
      });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('PRO-70: TEXT_CONTACT_INFO when the name carries a social handle', async () => {
      givenUser(fresh());
      await expect(service.updateOnboarding('u1', { firstName: 'zalo-anna' })).rejects.toMatchObject({
        code: ErrorCode.TEXT_CONTACT_INFO,
      });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('ACC-60: NOT_FOUND for a deleted account', async () => {
      givenUser(buildUser({ status: MemberStatus.DELETED }));
      await expect(service.updateOnboarding('u1', { gender: Gender.MAN })).rejects.toMatchObject({
        code: UserErrorCode.NOT_FOUND,
      });
    });
  });

  describe('confirmBirthday', () => {
    const identities = [{ provider: 'GOOGLE', providerUserId: 'sub-1', email: 'a@gmail.com' }] as Identity[];

    beforeEach(() => {
      prisma.identity.findMany.mockResolvedValue(identities);
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
    });

    it('PRO-4: stores the birthday and birthday_confirmed_at once', async () => {
      givenUser(fresh({ firstName: 'An' }));
      await service.confirmBirthday('u1', '1995-06-01');
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'u1', birthdayConfirmedAt: null },
        data: { birthday: new Date('1995-06-01T00:00:00.000Z'), birthdayConfirmedAt: TEST_NOW },
      });
      expect(deletion.deleteUnderage).not.toHaveBeenCalled();
    });

    it('P1.1: exactly 18 today (UTC) is allowed', async () => {
      givenUser(fresh());
      await expect(service.confirmBirthday('u1', '2008-03-15')).resolves.toBeDefined();
      expect(deletion.deleteUnderage).not.toHaveBeenCalled();
    });

    it('PRO-4 / P1.2: under 18 deletes the account and throws UNDERAGE', async () => {
      givenUser(fresh());
      await expect(service.confirmBirthday('u1', '2008-03-16')).rejects.toMatchObject({
        code: UserErrorCode.UNDERAGE,
      });
      expect(deletion.deleteUnderage).toHaveBeenCalledWith('u1', identities);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('PRO-4a: a blocked identity gets UNDERAGE whatever date it sends', async () => {
      givenUser(fresh());
      underage.isBlocked.mockResolvedValue(true);
      await expect(service.confirmBirthday('u1', '1990-01-01')).rejects.toMatchObject({
        code: UserErrorCode.UNDERAGE,
      });
      expect(underage.isBlocked).toHaveBeenCalledWith(identities);
      expect(deletion.deleteUnderage).toHaveBeenCalledWith('u1', identities);
    });

    it('PRO-4: older than 100 → INVALID_BIRTHDAY', async () => {
      givenUser(fresh());
      await expect(service.confirmBirthday('u1', '1900-01-01')).rejects.toMatchObject({
        code: UserErrorCode.INVALID_BIRTHDAY,
      });
      expect(deletion.deleteUnderage).not.toHaveBeenCalled();
    });

    it('PRO-4a: a future date → INVALID_BIRTHDAY', async () => {
      givenUser(fresh());
      await expect(service.confirmBirthday('u1', '2026-03-16')).rejects.toMatchObject({
        code: UserErrorCode.INVALID_BIRTHDAY,
      });
      expect(deletion.deleteUnderage).not.toHaveBeenCalled();
    });

    it('PRO-4 / P1.3: an already confirmed birthday → BIRTHDAY_LOCKED', async () => {
      givenUser(buildUser());
      await expect(service.confirmBirthday('u1', '1995-06-01')).rejects.toMatchObject({
        code: UserErrorCode.BIRTHDAY_LOCKED,
      });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('PRO-4 / P1.3: a concurrent confirm that lost the race → BIRTHDAY_LOCKED', async () => {
      givenUser(fresh());
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.confirmBirthday('u1', '1995-06-01')).rejects.toMatchObject({
        code: UserErrorCode.BIRTHDAY_LOCKED,
      });
    });

    it('PRO-4: UNDERAGE and BIRTHDAY_LOCKED are 403, INVALID_BIRTHDAY 400', async () => {
      givenUser(fresh());
      await expect(service.confirmBirthday('u1', '2020-01-01')).rejects.toMatchObject({ status: 403 });
      await expect(service.confirmBirthday('u1', '1800-01-01')).rejects.toMatchObject({ status: 400 });
    });

    it('ACC-60: NOT_FOUND for a deleted account', async () => {
      givenUser(fresh({ status: MemberStatus.DELETED }));
      await expect(service.confirmBirthday('u1', '1995-06-01')).rejects.toMatchObject({
        code: UserErrorCode.NOT_FOUND,
      });
    });
  });

  describe('updateLocation', () => {
    const HCMC = { lat: 10.7769, lng: 106.7009 };
    /** ~0.11 km north of HCMC. */
    const near = { lat: 10.7779, lng: 106.7009 };
    /** ~2.2 km north of HCMC. */
    const far = { lat: 10.7969, lng: 106.7009 };

    it('PRO-10a: stores the coordinates, location_updated_at and a valid time zone', async () => {
      givenUser(fresh({ firstName: 'An' }));
      await service.updateLocation('u1', { ...HCMC, timeZone: 'Asia/Ho_Chi_Minh' });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { ...HCMC, locationUpdatedAt: TEST_NOW, timeZone: 'Asia/Ho_Chi_Minh' },
      });
    });

    it('PRO-10a: an unknown time zone is ignored, the location still stored', async () => {
      givenUser(fresh());
      await service.updateLocation('u1', { ...HCMC, timeZone: 'Mars/Olympus' });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { ...HCMC, locationUpdatedAt: TEST_NOW },
      });
    });

    it.each([
      ['lat > 90', { lat: 90.1, lng: 0 }],
      ['lat < -90', { lat: -90.1, lng: 0 }],
      ['lng > 180', { lat: 0, lng: 180.1 }],
      ['lng < -180', { lat: 0, lng: -180.1 }],
      ['NaN', { lat: Number.NaN, lng: 0 }],
      ['Infinity', { lat: 0, lng: Number.POSITIVE_INFINITY }],
    ])('PRO-10a: INVALID_LOCATION when %s', async (_label, input) => {
      givenUser(fresh());
      await expect(service.updateLocation('u1', input)).rejects.toMatchObject({
        code: UserErrorCode.INVALID_LOCATION,
        status: 400,
      });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('PRO-10a: the bounds themselves are valid', async () => {
      givenUser(fresh());
      await service.updateLocation('u1', { lat: -90, lng: 180 });
      expect(prisma.user.update).toHaveBeenCalled();
    });

    it('PRO-10a: within 15 min and under 1 km the update is ignored, not an error', async () => {
      givenUser(buildUser({ ...HCMC, locationUpdatedAt: new Date(TEST_NOW.getTime() - 5 * MIN) }));
      await expect(service.updateLocation('u1', near)).resolves.toBeDefined();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('PRO-10a: within 15 min but moved more than 1 km the update passes', async () => {
      givenUser(buildUser({ ...HCMC, locationUpdatedAt: new Date(TEST_NOW.getTime() - 5 * MIN) }));
      await service.updateLocation('u1', far);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { ...far, locationUpdatedAt: TEST_NOW },
      });
    });

    it('PRO-10a: 15 min after the previous one a small move is stored', async () => {
      givenUser(buildUser({ ...HCMC, locationUpdatedAt: new Date(TEST_NOW.getTime() - 15 * MIN) }));
      await service.updateLocation('u1', near);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { ...near, locationUpdatedAt: TEST_NOW },
      });
    });

    it('PRO-10a: USERS_LOCATION_MIN_INTERVAL_S overrides the 15-min default', async () => {
      await build({ 'users.locationMinIntervalS': 60 });
      givenUser(buildUser({ ...HCMC, locationUpdatedAt: new Date(TEST_NOW.getTime() - 2 * MIN) }));
      await service.updateLocation('u1', near);
      expect(prisma.user.update).toHaveBeenCalled();
    });

    it('PRO-10a: a throttled update still saves a changed time zone only', async () => {
      givenUser(
        buildUser({ ...HCMC, timeZone: 'UTC', locationUpdatedAt: new Date(TEST_NOW.getTime() - 5 * MIN) }),
      );
      await service.updateLocation('u1', { ...near, timeZone: 'Asia/Bangkok' });
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { timeZone: 'Asia/Bangkok' },
      });
    });

    it('PRO-10a: a throttled update with the same time zone writes nothing', async () => {
      givenUser(
        buildUser({
          ...HCMC,
          timeZone: 'Asia/Ho_Chi_Minh',
          locationUpdatedAt: new Date(TEST_NOW.getTime() - 5 * MIN),
        }),
      );
      await service.updateLocation('u1', { ...near, timeZone: 'Asia/Ho_Chi_Minh' });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('ACC-60: NOT_FOUND for a deleted account', async () => {
      givenUser(buildUser({ status: MemberStatus.DELETED }));
      await expect(service.updateLocation('u1', HCMC)).rejects.toMatchObject({
        code: UserErrorCode.NOT_FOUND,
      });
    });
  });

  describe('completeOnboarding', () => {
    beforeEach(() => prisma.user.updateMany.mockResolvedValue({ count: 1 }));

    it('PRO-9: every step and current consent → ACTIVE with onboardingCompletedAt = now, onboarded event once', async () => {
      givenUser(ready());
      await service.completeOnboarding('u1');
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'u1', onboardingCompletedAt: null, status: MemberStatus.ONBOARDING },
        data: { status: MemberStatus.ACTIVE, onboardingCompletedAt: TEST_NOW },
      });
      expect(events.named(USER_EVENTS.onboarded)).toEqual([
        { event: USER_EVENTS.onboarded, payload: { userId: 'u1' } },
      ]);
    });

    it('PRO-4b: ONBOARDING_INCOMPLETE carries the next step', async () => {
      givenUser(ready({ lat: null, lng: null }));
      const error = await service.completeOnboarding('u1').catch((e: unknown) => e);
      expect(error).toMatchObject({ code: UserErrorCode.ONBOARDING_INCOMPLETE, status: 400 });
      expect((error as { getResponse(): object }).getResponse()).toMatchObject({
        nextStep: OnboardingStep.LOCATION,
      });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });

    it('PRO-4b: ONBOARDING_INCOMPLETE with consentRequired when the current terms are not accepted', async () => {
      givenUser(ready());
      consents.hasCurrent.mockResolvedValue(false);
      const error = await service.completeOnboarding('u1').catch((e: unknown) => e);
      expect(error).toMatchObject({ code: UserErrorCode.ONBOARDING_INCOMPLETE });
      expect((error as { getResponse(): object }).getResponse()).toMatchObject({ consentRequired: true });
      expect(consents.hasCurrent).toHaveBeenCalledWith('u1');
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('PRO-4b: idempotent once done: no write, no event', async () => {
      givenUser(buildUser());
      const me = await service.completeOnboarding('u1');
      expect(me.onboarding.completed).toBe(true);
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });

    it('PRO-9: a concurrent completion that changed nothing emits no second event', async () => {
      givenUser(ready());
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      await service.completeOnboarding('u1');
      expect(events.emitted).toHaveLength(0);
    });

    it('ACC-60: NOT_FOUND for a deleted account', async () => {
      givenUser(ready({ status: MemberStatus.DELETED }));
      await expect(service.completeOnboarding('u1')).rejects.toMatchObject({ code: UserErrorCode.NOT_FOUND });
    });
  });

  describe('updateLocale', () => {
    it('APP-7a: stores the locale and returns me', async () => {
      givenUser(buildUser());
      await service.updateLocale('u1', 'vi' as never);
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { locale: 'vi' } });
    });

    it('ACC-60: NOT_FOUND for a deleted account', async () => {
      givenUser(buildUser({ status: MemberStatus.DELETED }));
      await expect(service.updateLocale('u1', 'vi' as never)).rejects.toMatchObject({
        code: UserErrorCode.NOT_FOUND,
      });
    });
  });
});
