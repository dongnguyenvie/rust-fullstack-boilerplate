// Creates the first admin from the environment: `pnpm --filter api seed:admin`.
//
// Env: ADMIN_EMAIL, ADMIN_PASSWORD (at least 12 characters).
// Idempotent: an existing admin with that email is left alone, so this never resets a password
// or an enrolled authenticator. The admin enrols TOTP at first sign-in (ACC-82).
import { PrismaPg } from '@prisma/adapter-pg';
import { ADMIN_PASSWORD_MIN_LENGTH, RoleName } from '@repo/core';
import * as argon2 from 'argon2';
import * as dotenv from 'dotenv';
import { PrismaClient } from '../../src/modules/@core/prisma/generated';

dotenv.config();

export async function seedAdmin(prisma: PrismaClient) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD.');
  if (password.length < ADMIN_PASSWORD_MIN_LENGTH)
    throw new Error(`ADMIN_PASSWORD needs at least ${ADMIN_PASSWORD_MIN_LENGTH} characters.`);

  const existing = await prisma.adminAccount.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin ${email} already exists; nothing changed.`);
    return;
  }
  await prisma.adminAccount.create({
    data: {
      email,
      passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      role: RoleName.ADMIN,
    },
  });
  console.log(`Created admin ${email}. TOTP enrolment happens at first sign-in.`);
}

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    await seedAdmin(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
