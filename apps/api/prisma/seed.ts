// The schema's `client` generator writes to src/modules/@core/prisma/generated,
// not node_modules/@prisma/client — so that is where PrismaClient comes from.
// Importing it from '@prisma/client' compiles to nothing and fails at runtime.
import { PrismaClient } from '../src/modules/@core/prisma/generated';
import { PrismaPg } from '@prisma/adapter-pg';
import * as dotenv from 'dotenv';

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// `pnpm --filter api seed` (also `prisma db seed`). Idempotent reference data every environment needs:
// legal v1, the app config row and the first admin (when ADMIN_EMAIL / ADMIN_PASSWORD are set).
// Staff roles and their permissions are code (`ROLE_PERMISSIONS` in @repo/core), not rows.
// The subscription catalog is code too (no table). SEED_DEMO=true also runs the demo members.
import { seedAdmin } from './seed/admin';

/**
 * WEB-12c: a fresh database has no legal documents, so the public pages show
 * "not published" and consent has nothing to link to. Publish a placeholder v1
 * of each document in EN and VI, only where that type + locale has none, so a
 * version published from the admin console is never overwritten.
 */
const LEGAL_PLACEHOLDER_BODY = {
  en: 'Placeholder published by the development seed. Replace it from Admin → Legal documents.',
  vi: 'Bản tạm do seed phát triển đăng. Hãy thay trong Admin → Tài liệu pháp lý.',
};
const LEGAL_PLACEHOLDER_TITLES: Record<string, { en: string; vi: string }> = {
  TERMS: { en: 'Terms of Service', vi: 'Điều khoản dịch vụ' },
  PRIVACY: { en: 'Privacy Policy', vi: 'Chính sách quyền riêng tư' },
  COMMUNITY_GUIDELINES: { en: 'Community Guidelines', vi: 'Quy tắc cộng đồng' },
};

async function seedLegalDocuments() {
  let created = 0;
  for (const [type, titles] of Object.entries(LEGAL_PLACEHOLDER_TITLES)) {
    for (const locale of ['en', 'vi'] as const) {
      if (await prisma.legalDocument.findFirst({ where: { type, locale }, select: { id: true } })) continue;
      const content = `# ${titles[locale]}\n\n${LEGAL_PLACEHOLDER_BODY[locale]}`;
      await prisma.legalDocument.create({ data: { type, locale, version: '1', content } });
      created++;
    }
  }
  console.log(`✅ Legal documents: ${created} placeholder v1 published`);
}

/** APP-21: the single `default` row, maintenance off and no forced update. An existing row is never touched. */
async function seedAppConfig() {
  await prisma.appConfig.upsert({
    where: { id: 'default' },
    create: { id: 'default', maintenanceEnabled: false },
    update: {},
  });
  console.log('✅ App config: default row present');
}

async function main() {
  await seedLegalDocuments();
  await seedAppConfig();
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) await seedAdmin(prisma);
  else console.log('⏭  Admin: ADMIN_EMAIL / ADMIN_PASSWORD not set, skipped');
  if (process.env.SEED_DEMO === 'true') {
    if (process.env.NODE_ENV === 'production') throw new Error('SEED_DEMO=true is refused in production.');
    await import('./seed/demo-members'); // runs on import, uses its own client
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
