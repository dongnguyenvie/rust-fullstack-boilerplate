import { bootApp, type E2eApp } from './support/app';
import { newClient, signUp, uniqueEmail } from './support/accounts';
import { addPhoto, waitForApprovedPhotos } from './support/onboarding';

const ME = `onboarding { completed nextStep } status`;
const mutate = (name: string, type: string) =>
  `mutation($input: ${type}!) { ${name}(input: $input) { me { ${ME} } } }`;

describe('e2e: onboarding to ACTIVE (ENG-454)', () => {
  let app: E2eApp;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('walks every step in order and refuses completion until the last one', async () => {
    const client = newClient(app);
    await signUp(app, client, uniqueEmail('onboard'));
    const next = async () => (await client.ok(`query { me { me { ${ME} } } }`)).me.me.onboarding.nextStep;

    expect(await next()).toBe('NAME');
    expect(await client.errorCode(`mutation { completeOnboarding { me { status } } }`)).not.toBeNull();

    await client.ok(mutate('updateOnboarding', 'UpdateOnboardingInput'), { input: { firstName: 'Linh' } });
    expect(await next()).toBe('BIRTHDAY');

    // 18+ is accepted.
    await client.ok(mutate('confirmBirthday', 'ConfirmBirthdayInput'), { input: { birthday: '1998-04-02' } });
    expect(await next()).toBe('GENDER');

    await client.ok(mutate('updateOnboarding', 'UpdateOnboardingInput'), { input: { gender: 'WOMAN' } });
    expect(await next()).toBe('INTERESTED_IN');

    await client.ok(mutate('updateOnboarding', 'UpdateOnboardingInput'), {
      input: { interestedIn: ['MAN'] },
    });
    expect(await next()).toBe('PHOTOS');

    await addPhoto(app, client);
    expect(await next()).toBe('PHOTOS'); // two photos are the minimum
    await addPhoto(app, client);
    expect(await next()).toBe('LOCATION');

    await client.ok(mutate('updateLocation', 'UpdateLocationInput'), {
      input: { lat: 10.7769, lng: 106.7009, timeZone: 'Asia/Ho_Chi_Minh' },
    });
    expect(await next()).toBe('DONE');

    // The screening worker approves both photos (stub provider) before the member shows in anyone's deck.
    await waitForApprovedPhotos(app, client.userId!, 2);
    const done = await client.ok(`mutation { completeOnboarding { me { ${ME} } } }`);
    expect(done.completeOnboarding.me).toMatchObject({
      status: 'ACTIVE',
      onboarding: { completed: true, nextStep: 'DONE' },
    });

    const row = await app.prisma.user.findUniqueOrThrow({ where: { id: client.userId! } });
    expect(row.status).toBe('ACTIVE');
    expect(row.onboardingCompletedAt).not.toBeNull();
    expect(await app.prisma.photo.count({ where: { userId: client.userId!, deletedAt: null } })).toBe(2);
  });

  it('refuses a birthday under 18 and ends the account (PRO-4)', async () => {
    const client = newClient(app);
    await signUp(app, client, uniqueEmail('minor'));
    await client.ok(mutate('updateOnboarding', 'UpdateOnboardingInput'), { input: { firstName: 'Tre' } });
    const seventeen = new Date();
    seventeen.setUTCFullYear(seventeen.getUTCFullYear() - 17);

    const result = await client.request(mutate('confirmBirthday', 'ConfirmBirthdayInput'), {
      input: { birthday: seventeen.toISOString().slice(0, 10) },
    });
    expect(result.errors?.length).toBeGreaterThan(0);
    expect(await client.errorCode(`query { me { me { id } } }`)).toBe('UNAUTHENTICATED');
  });
});
