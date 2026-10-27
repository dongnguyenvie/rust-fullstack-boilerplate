import { randomBytes, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import type { E2eApp } from './app';
import { Client } from './client';

const REQUEST_OTP = `mutation($input: RequestEmailOtpInput!) { requestEmailOtp(input: $input) { challenge { challengeId } } }`;
const VERIFY_OTP = `mutation($input: VerifyEmailOtpInput!) {
  verifyEmailOtp(input: $input) { session { accessToken refreshToken isNewUser needsConsent user { id status } } }
}`;

let nextIp = 1;
/** A fresh forwarded IP per caller, so the per-IP OTP cap never couples two tests. */
export const newClient = (app: E2eApp) =>
  new Client(app.url, `10.77.${Math.floor(nextIp / 250)}.${(nextIp++ % 250) + 1}`);

export const uniqueEmail = (label: string) =>
  `${label}-${randomBytes(4).toString('hex')}@e2e.heartflint.test`;

/** Email-OTP sign-in with consent (ACC-1..11); the code is read from the mail sink. */
export async function signUp(app: E2eApp, client: Client, email: string) {
  const mailed = app.mail.sent.length;
  const { requestEmailOtp } = await client.ok(REQUEST_OTP, { input: { email } });
  const code = await app.mail.otpFor(email, mailed);
  const { verifyEmailOtp } = await client.ok(VERIFY_OTP, {
    input: {
      challengeId: requestEmailOtp.challenge.challengeId,
      code,
      consent: { termsVersion: '1', privacyVersion: '1' },
      device: { deviceId: client.deviceId, platform: 'IOS', deviceName: 'e2e', appVersion: '1.0.0' },
    },
  });
  const { session } = verifyEmailOtp;
  client.accessToken = session.accessToken;
  client.refreshToken = session.refreshToken;
  client.userId = session.user.id;
  return session;
}

/** A distinct, decodable JPEG: the screening job decodes and hashes the stored bytes. */
export function jpeg(seed: number) {
  const channel = (n: number) => (seed * 53 + n * 97) % 256;
  return sharp({
    create: {
      width: 640,
      height: 800,
      channels: 3,
      background: { r: channel(1), g: channel(2), b: channel(3) },
    },
  })
    .jpeg()
    .toBuffer();
}

export interface Persona {
  firstName: string;
  birthday: string;
  gender: 'MAN' | 'WOMAN' | 'NONBINARY';
  interestedIn: Array<'MAN' | 'WOMAN' | 'NONBINARY'>;
  lat: number;
  lng: number;
}

const CREATE_UPLOAD = `mutation($input: CreatePhotoUploadInput!) { createPhotoUpload(input: $input) { upload { uploadId uploadUrl } } }`;
let photoSeed = 1;

/** One photo through the presigned flow: create upload, PUT to the fake bucket, confirm. */
export async function addPhoto(app: E2eApp, client: Client) {
  const bytes = await jpeg(photoSeed++);
  const created = await client.ok(CREATE_UPLOAD, {
    input: { contentType: 'image/jpeg', sizeBytes: bytes.length },
  });
  const { uploadId, uploadUrl } = created.createPhotoUpload.upload;
  app.s3.upload(uploadUrl, bytes, 'image/jpeg');
  const confirmed = await client.ok(
    `mutation($input: ConfirmPhotoUploadInput!) { confirmPhotoUpload(input: $input) { photo { id moderationStatus } } }`,
    { input: { uploadId, width: 640, height: 800 } },
  );
  return confirmed.confirmPhotoUpload.photo as { id: string; moderationStatus: string };
}

/** Waits for the moderation queue worker to approve the member's photos (MOD-1). */
export async function waitForApprovedPhotos(app: E2eApp, userId: string, count: number) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const approved = await app.prisma.photo.count({
      where: { userId, deletedAt: null, moderationStatus: 'APPROVED' },
    });
    if (approved >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Photos of ${userId} were not approved in time`);
}

/** Sign-in plus the whole onboarding to ACTIVE (PRO-1..): name, birthday, gender, interest, 2 photos, location, complete. */
export async function createActiveMember(app: E2eApp, label: string, persona: Persona) {
  const client = newClient(app);
  const email = uniqueEmail(label);
  await signUp(app, client, email);
  const me = `onboarding { completed nextStep } status firstName`;

  await client.ok(
    `mutation($input: UpdateOnboardingInput!) { updateOnboarding(input: $input) { me { ${me} } } }`,
    {
      input: { firstName: persona.firstName, gender: persona.gender, interestedIn: persona.interestedIn },
    },
  );
  await client.ok(
    `mutation($input: ConfirmBirthdayInput!) { confirmBirthday(input: $input) { me { ${me} } } }`,
    {
      input: { birthday: persona.birthday },
    },
  );
  await addPhoto(app, client);
  await addPhoto(app, client);
  await client.ok(
    `mutation($input: UpdateLocationInput!) { updateLocation(input: $input) { me { ${me} } } }`,
    {
      input: { lat: persona.lat, lng: persona.lng, timeZone: 'Asia/Ho_Chi_Minh' },
    },
  );
  await waitForApprovedPhotos(app, client.userId!, 2);
  const done = await client.ok(`mutation { completeOnboarding { me { ${me} } } }`);
  return { client, email, me: done.completeOnboarding.me };
}
