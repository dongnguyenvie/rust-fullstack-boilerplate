// Dev seed: ~200 demo members around configurable centres so the discovery deck
// has something to show. `pnpm --filter api seed:demo`.
//
// Idempotent: every run first removes the members flagged `is_demo` (and their
// photos, files and objects in storage), then creates them again.
//
// Env (all optional):
//   SEED_DEMO_COUNT     number of members, default 200
//   SEED_DEMO_CENTRES   "lat,lng;lat,lng", default Ho Chi Minh City and Hanoi
//   SEED_DEMO_RADIUS_KM spread around each centre, default 15
//   SEED_DEV_EMAIL      some demo members like this account (once a swipes table exists)
// Photos come from randomuser.me portraits and are uploaded to the S3_* bucket,
// under S3_KEY_PREFIX like every API object (file rows keep the unprefixed key).
import { randomUUID } from 'node:crypto';
import { DeleteObjectsCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PrismaPg } from '@prisma/adapter-pg';
import { FileFeatureType, FileStatus, Gender, INTERESTS, LookingFor } from '@repo/core';
import * as dotenv from 'dotenv';
import { PrismaClient } from '../../src/modules/@core/prisma/generated';
import { normalizeKeyPrefix } from '@core/s3/storage-keys';

dotenv.config();

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const COUNT = Number(process.env.SEED_DEMO_COUNT ?? 200);
const RADIUS_KM = Number(process.env.SEED_DEMO_RADIUS_KM ?? 15);
const CENTRES = (process.env.SEED_DEMO_CENTRES ?? '10.7769,106.7009;21.0285,105.8542')
  .split(';')
  .map((pair) => pair.split(',').map(Number) as [number, number])
  .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));

const BUCKET = process.env.S3_BUCKET ?? '';
const KEY_PREFIX = normalizeKeyPrefix(process.env.S3_KEY_PREFIX);
const s3 = new S3Client({
  region: process.env.S3_REGION || 'us-east-1',
  endpoint: process.env.S3_ENDPOINT || undefined,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true' || undefined,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
  },
});

const WOMEN = [
  'Linh',
  'Mai',
  'Lan',
  'Hoa',
  'Trang',
  'Ngọc',
  'Thảo',
  'Hà',
  'Vy',
  'Chi',
  'Anh',
  'Yến',
  'Nhi',
  'Phương',
  'My',
  'Thu',
  'Quỳnh',
  'Hạnh',
  'Ly',
  'Trâm',
];
const MEN = [
  'Minh',
  'Huy',
  'Nam',
  'Khoa',
  'Long',
  'Đức',
  'Tuấn',
  'Hùng',
  'Bảo',
  'Phúc',
  'Quân',
  'Sơn',
  'Thành',
  'Việt',
  'Dũng',
  'Khang',
  'Tâm',
  'Hiếu',
  'Kiên',
  'Lâm',
];
const NEUTRAL = ['An', 'Bình', 'Dương', 'Giang', 'Hải', 'Khánh', 'Nguyên', 'Phong', 'Sương', 'Vân'];

const BIOS: Array<[string, string]> = [
  ['Coffee first, plans second.', 'Cà phê trước, kế hoạch sau.'],
  ['Weekend hikes and street food.', 'Cuối tuần đi trekking và ăn vặt.'],
  ['Dog person. Will trade playlists.', 'Mê chó. Sẵn sàng đổi playlist.'],
  ['Looking for someone to explore new cafes with.', 'Tìm người cùng khám phá quán cà phê mới.'],
  ['Engineer by day, amateur cook by night.', 'Ban ngày làm kỹ sư, ban đêm làm đầu bếp nghiệp dư.'],
  ['Beach trips beat city breaks.', 'Đi biển vui hơn đi phố.'],
  ['Bookworm with a gym habit.', 'Mọt sách nhưng vẫn đi tập gym.'],
  ['Always up for karaoke.', 'Lúc nào cũng sẵn sàng đi karaoke.'],
  ['Photographer chasing golden hour.', 'Chụp ảnh đuổi theo hoàng hôn.'],
  ['New in town, show me your favourite spot.', 'Mới đến thành phố, chỉ mình chỗ bạn thích nhé.'],
];
const JOBS = [
  'Designer',
  'Software engineer',
  'Nurse',
  'Teacher',
  'Marketing manager',
  'Barista',
  'Accountant',
  'Photographer',
  'Architect',
  'Product manager',
];
const COMPANIES = ['Saigon Studio', 'Lotus Labs', 'Pho Digital', 'Banyan Co', 'Mekong Works'];
const SCHOOLS = [
  'Hanoi University',
  'HCMC University of Technology',
  'RMIT Vietnam',
  'FPT University',
  'Foreign Trade University',
];
const LOOKING_FOR = Object.values(LookingFor);

const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(list: readonly T[]): T => list[rand(list.length)]!;
const sample = <T>(list: readonly T[], n: number): T[] =>
  [...list].sort(() => Math.random() - 0.5).slice(0, n);

function pickGender(): Gender {
  const r = Math.random();
  return r < 0.46 ? Gender.WOMAN : r < 0.92 ? Gender.MAN : Gender.NONBINARY;
}

function pickInterestedIn(gender: Gender): Gender[] {
  const r = Math.random();
  if (r < 0.7)
    return gender === Gender.MAN
      ? [Gender.WOMAN]
      : gender === Gender.WOMAN
        ? [Gender.MAN]
        : [Gender.WOMAN, Gender.MAN];
  if (r < 0.85) return [Gender.WOMAN, Gender.MAN];
  if (r < 0.93) return [gender];
  return [Gender.WOMAN, Gender.MAN, Gender.NONBINARY];
}

/** A point within `radiusKm` of the centre, uniform over the disc. */
function around([lat, lng]: [number, number], radiusKm: number) {
  const r = radiusKm * Math.sqrt(Math.random());
  const theta = Math.random() * 2 * Math.PI;
  return {
    lat: lat + (r * Math.sin(theta)) / 111.32,
    lng: lng + (r * Math.cos(theta)) / (111.32 * Math.cos((lat * Math.PI) / 180)),
  };
}

function birthdayForAge(age: number): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear() - age - 1, now.getUTCMonth(), now.getUTCDate() + 1 + rand(360)),
  );
}

// randomuser.me has 100 portraits per kind. Dealing from a shuffled deck means a portrait is
// reused only after all 100 were dealt, instead of at random (which duplicated cards early).
const portraitDecks: Record<'women' | 'men', number[]> = { women: [], men: [] };
function dealPortrait(kind: 'women' | 'men'): number {
  const deck = portraitDecks[kind];
  if (!deck.length)
    deck.push(
      ...sample(
        Array.from({ length: 100 }, (_, i) => i),
        100,
      ),
    );
  return deck.pop()!;
}

const portraitCache = new Map<string, Promise<Buffer>>();
function portrait(kind: 'women' | 'men', index: number): Promise<Buffer> {
  const url = `https://randomuser.me/api/portraits/${kind}/${index}.jpg`;
  let cached = portraitCache.get(url);
  if (!cached) {
    cached = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`${url} -> ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    });
    portraitCache.set(url, cached);
  }
  return cached;
}

async function removeDemoMembers() {
  const demo = await prisma.user.findMany({ where: { isDemo: true }, select: { id: true } });
  if (!demo.length) return;
  const ids = demo.map((u) => u.id);
  const files = await prisma.file.findMany({
    where: { ownerUserId: { in: ids } },
    select: { storageKey: true },
  });
  for (let i = 0; i < files.length; i += 1000) {
    const batch = files.slice(i, i + 1000);
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: { Objects: batch.map((f) => ({ Key: `${KEY_PREFIX}${f.storageKey}` })) },
      }),
    );
  }
  await prisma.$transaction([
    prisma.photo.deleteMany({ where: { userId: { in: ids } } }),
    prisma.file.deleteMany({ where: { ownerUserId: { in: ids } } }),
    prisma.profile.deleteMany({ where: { userId: { in: ids } } }),
    prisma.discoveryPreference.deleteMany({ where: { userId: { in: ids } } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
  console.log(`removed ${ids.length} previous demo members`);
}

/** Some demo members like the dev account, once a swipes table exists; silent otherwise. */
async function likeDevAccount(demoIds: string[]) {
  const email = process.env.SEED_DEV_EMAIL;
  if (!email) return;
  const exists = await prisma.$queryRaw<
    { t: string | null }[]
  >`SELECT to_regclass('public.swipes')::text AS t`;
  if (!exists[0]?.t) return;
  const dev = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!dev) {
    console.log(`SEED_DEV_EMAIL ${email} has no account yet: skipped pre-likes`);
    return;
  }
  try {
    for (const id of sample(demoIds, Math.min(15, demoIds.length))) {
      await prisma.$executeRaw`INSERT INTO swipes (id, swiper_id, target_id, action) VALUES (gen_random_uuid(), ${id}::uuid, ${dev.id}::uuid, 'LIKE') ON CONFLICT DO NOTHING`;
    }
    console.log('demo members pre-liked the dev account');
  } catch (error) {
    console.warn(`pre-likes skipped, swipes table has another shape: ${(error as Error).message}`);
  }
}

async function main() {
  if (!CENTRES.length) throw new Error('SEED_DEMO_CENTRES has no valid "lat,lng" pair');
  if (!BUCKET) throw new Error('S3_BUCKET is not set');
  await removeDemoMembers();

  const now = Date.now();
  const demoIds: string[] = [];
  for (let n = 0; n < COUNT; n++) {
    const gender = pickGender();
    const age = 18 + rand(28);
    const centre = CENTRES[n % CENTRES.length]!;
    const { lat, lng } = around(centre, RADIUS_KM);
    const id = randomUUID();
    const name = pick(gender === Gender.WOMAN ? WOMEN : gender === Gender.MAN ? MEN : NEUTRAL);
    const [bioEn, bioVi] = pick(BIOS);
    const locale = Math.random() < 0.6 ? 'vi' : 'en';
    // Most members were active today, some a week or three ago, so every ordering bucket is filled.
    const idleHours = Math.random() < 0.6 ? rand(24) : Math.random() < 0.7 ? 24 + rand(144) : 168 + rand(500);

    await prisma.user.create({
      data: {
        id,
        email: `demo-${n + 1}@demo.heartflint.test`,
        isDemo: true,
        status: 'ACTIVE',
        firstName: name,
        birthday: birthdayForAge(age),
        birthdayConfirmedAt: new Date(),
        gender,
        interestedIn: pickInterestedIn(gender),
        lat,
        lng,
        locationUpdatedAt: new Date(now - idleHours * 3_600_000),
        lastActiveAt: new Date(now - idleHours * 3_600_000),
        timeZone: 'Asia/Ho_Chi_Minh',
        locale,
        onboardingCompletedAt: new Date(),
      },
    });
    await prisma.profile.create({
      data: {
        userId: id,
        bio: locale === 'vi' ? bioVi : bioEn,
        jobTitle: pick(JOBS),
        company: Math.random() < 0.6 ? pick(COMPANIES) : null,
        school: Math.random() < 0.5 ? pick(SCHOOLS) : null,
        heightCm: 150 + rand(45),
        lookingFor: pick(LOOKING_FOR),
        interests: sample(INTERESTS, 2 + rand(4)),
        showGender: Math.random() < 0.9,
      },
    });
    const spread = Math.min(80, age + 5 + rand(10));
    await prisma.discoveryPreference.create({
      data: {
        userId: id,
        maxDistanceKm: pick([25, 40, 60, 80, 120, 160]),
        ageMin: Math.max(18, age - 5 - rand(6)),
        ageMax: spread,
        widenWhenEmpty: true,
      },
    });

    const kinds: Array<'women' | 'men'> =
      gender === Gender.WOMAN ? ['women'] : gender === Gender.MAN ? ['men'] : ['women', 'men'];
    const photoCount = 2 + rand(5);
    for (let position = 0; position < photoCount; position++) {
      const kind = kinds[position % kinds.length]!;
      const bytes = await portrait(kind, dealPortrait(kind));
      const fileId = randomUUID();
      const key = `files/${id}/${FileFeatureType.PROFILE_PHOTO.toLowerCase()}/${fileId}.jpg`;
      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: `${KEY_PREFIX}${key}`,
          Body: bytes,
          ContentType: 'image/jpeg',
        }),
      );
      await prisma.file.create({
        data: {
          id: fileId,
          ownerUserId: id,
          storageKey: key,
          bucket: BUCKET,
          originalName: 'photo.jpg',
          contentType: 'image/jpeg',
          size: bytes.length,
          featureType: FileFeatureType.PROFILE_PHOTO,
          status: FileStatus.ATTACHED,
        },
      });
      await prisma.photo.create({
        data: {
          userId: id,
          fileId,
          storageKey: key,
          bucket: BUCKET,
          position,
          width: 512,
          height: 512,
          contentType: 'image/jpeg',
          sizeBytes: bytes.length,
          moderationStatus: 'APPROVED',
          moderatedAt: new Date(),
        },
      });
    }
    demoIds.push(id);
    if ((n + 1) % 20 === 0) console.log(`${n + 1}/${COUNT} demo members`);
  }

  await likeDevAccount(demoIds);
  console.log(`seeded ${demoIds.length} demo members`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
