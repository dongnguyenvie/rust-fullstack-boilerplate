import sharp from 'sharp';
import { newClient, signUp, uniqueEmail } from './accounts';
import type { E2eApp } from './app';
import type { Client } from './client';

// Heart Flint's member flow (ENG-565): profile photos and the dating onboarding to ACTIVE. Only the
// domain suites import it; a fork replaces it with its own product flow and keeps `accounts.ts`.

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
