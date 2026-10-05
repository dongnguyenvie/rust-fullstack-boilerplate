// The schema's `client` generator writes to src/modules/@core/prisma/generated,
// not node_modules/@prisma/client — so that is where PrismaClient comes from.
// Importing it from '@prisma/client' compiles to nothing and fails at runtime.
import { PrismaClient } from '../src/modules/@core/prisma/generated';
import { PrismaPg } from '@prisma/adapter-pg';
import { Privilege, RoleName, PERMISSIONS, ROLE_PERMISSIONS, ROLE_DESCRIPTIONS } from '@repo/core';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import * as dotenv from 'dotenv';

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// RS256 private key from env (base64-encoded PEM)
const privateKey = process.env.JWT_PRIVATE_KEY
  ? Buffer.from(process.env.JWT_PRIVATE_KEY, 'base64').toString('utf8')
  : null;

function generateToken(userId: string, email: string): string | null {
  if (!privateKey) return null;
  return jwt.sign({ sub: userId, email }, privateKey, {
    algorithm: 'RS256',
    expiresIn: '1d',
  });
}

/**
 * Must stay in step with SEED_USERS in
 * `src/modules/@core/seed/seed.service.ts`, which is what `SEED_ON_START=true`
 * runs at boot. Same accounts, same passwords: two seed paths handing out
 * different credentials for the same email is worse than either one alone.
 *
 * This path exists for `prisma db seed` / `pnpm prisma:seed`, where the API is
 * not running. It is self-sufficient: it seeds the permission catalog, the staff
 * roles + their permission sets, the demo staff users, and their role assignments.
 */
const DEMO_ACCOUNTS = [
  {
    email: 'admin@heartflint.dev',
    password: 'Admin@2026!Secure',
    name: 'Admin',
    privileges: [Privilege.SUPER_ADMIN],
    roles: [RoleName.ADMIN],
  },
  {
    email: 'moderator@heartflint.dev',
    password: 'Moderator@2026!Secure',
    name: 'Moderator',
    privileges: [] as number[],
    roles: [RoleName.MODERATOR],
  },
];

/** Seed the permission catalog and the staff roles with their permission sets. */
async function seedRbac() {
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: p.key },
      update: { resource: p.resource, action: p.action, description: p.description },
      create: { key: p.key, resource: p.resource, action: p.action, description: p.description },
    });
  }

  for (const name of Object.values(RoleName)) {
    // Moderator is the default role for newly invited staff; admins can move the flag later.
    const isDefault = name === RoleName.MODERATOR;
    const role = await prisma.role.upsert({
      where: { name },
      update: { description: ROLE_DESCRIPTIONS[name], isDefault },
      create: { name, description: ROLE_DESCRIPTIONS[name], isDefault },
    });
    const permissions = await prisma.permission.findMany({
      where: { key: { in: ROLE_PERMISSIONS[name] } },
      select: { id: true },
    });
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
      prisma.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: role.id, permissionId: p.id })),
        skipDuplicates: true,
      }),
    ]);
  }
  console.log(`✅ RBAC: ${PERMISSIONS.length} permissions, ${Object.values(RoleName).length} roles`);
}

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
  console.log('🌱 Seeding demo staff accounts...\n');

  await seedRbac();
  await seedLegalDocuments();

  const tokens: Record<string, string | null> = {};

  for (const account of DEMO_ACCOUNTS) {
    console.log(`→ ${account.email}`);

    const hashedPassword = await bcrypt.hash(account.password, 10);
    const user = await prisma.user.upsert({
      where: { email: account.email },
      // Re-seeding has to correct an existing row — otherwise a user seeded
      // before a password or privilege change keeps the stale values and the
      // credentials in the README stop working.
      update: {
        password: hashedPassword,
        name: account.name,
        privileges: account.privileges,
      },
      create: {
        email: account.email,
        password: hashedPassword,
        name: account.name,
        privileges: account.privileges,
      },
    });

    // Assign role(s) via user_roles.
    const roles = await prisma.role.findMany({
      where: { name: { in: account.roles } },
      select: { id: true },
    });
    for (const role of roles) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: role.id } },
        create: { userId: user.id, roleId: role.id },
        update: {},
      });
    }
    console.log(`  ✅ DB: ${user.id} [${account.roles.join(',')}]`);

    tokens[account.email] = generateToken(user.id, user.email);
  }

  console.log('\n📋 Demo credentials:');
  for (const a of DEMO_ACCOUNTS) {
    console.log(`  ${a.email} | ${a.password}`);
  }

  if (privateKey) {
    console.log('\n🔑 JWT Tokens (RS256, 1 day):');
    for (const [email, token] of Object.entries(tokens)) {
      console.log(`  ${email}:\n  ${token}\n`);
    }
  } else {
    console.log('\n⚠️  JWT_PRIVATE_KEY not set — use login mutation to get tokens');
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
