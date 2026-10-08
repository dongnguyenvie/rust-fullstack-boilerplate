// The schema's `client` generator writes to src/modules/@core/prisma/generated,
// not node_modules/@prisma/client — so that is where PrismaClient comes from.
// Importing it from '@prisma/client' compiles to nothing and fails at runtime.
import { PrismaClient } from '../src/modules/@core/prisma/generated';
import { PrismaPg } from '@prisma/adapter-pg';
import * as dotenv from 'dotenv';

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// `prisma db seed` / `pnpm prisma:seed`: development reference data only. Staff are
// AdminAccount rows created by `pnpm --filter api seed:admin`; demo members by `seed:demo`.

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

async function main() {
  await seedLegalDocuments();
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
