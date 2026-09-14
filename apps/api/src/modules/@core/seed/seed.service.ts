import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { Privilege, RoleName, PERMISSIONS, ROLE_PERMISSIONS, ROLE_DESCRIPTIONS } from '@repo/core';
import * as bcrypt from 'bcrypt';

// Demo staff accounts for the admin console. Members are never seeded here:
// they sign in with OTP or Google / Apple, not a password.
const SEED_USERS = [
  {
    email: 'admin@heartflint.dev',
    password: 'Admin@2026!Secure',
    name: 'Admin',
    // SUPER_ADMIN is the only meaningful privilege — a break-glass bypass.
    privileges: [Privilege.SUPER_ADMIN],
    roles: [RoleName.ADMIN],
  },
  {
    email: 'moderator@heartflint.dev',
    password: 'Moderator@2026!Secure',
    name: 'Moderator',
    privileges: [],
    roles: [RoleName.MODERATOR],
  },
];

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    if (!this.config.get<boolean>('seed.onStart')) return;

    this.logger.log('Seeding...');
    // Seeding is best-effort. A throw escaping this lifecycle hook aborts the
    // whole Nest bootstrap, so a missing migration or an unreachable DB would
    // take the API down instead of just skipping demo data. Each step is caught
    // separately; they depend on each other only through data (assignment finds
    // no roles / no users and skips), so one failure still lets the rest run.
    const results = [
      await this.runStep('permissions', () => this.seedPermissions()),
      await this.runStep('roles', () => this.seedRoles()),
      await this.runStep('users', () => this.seedUsers()),
      await this.runStep('role assignment', () => this.assignRoles()),
    ];

    if (results.every(Boolean)) {
      this.logger.log('Seed complete');
    } else {
      this.logger.warn('Seed finished with errors — see above. App continues to boot.');
    }
  }

  /** Runs one seed step, logging and swallowing any failure. */
  private async runStep(name: string, step: () => Promise<void>): Promise<boolean> {
    try {
      await step();
      return true;
    } catch (err) {
      const e = err as Error;
      this.logger.error(`Seed step "${name}" failed: ${e?.message}`, e?.stack);
      return false;
    }
  }

  /** Upsert the permission catalog (the `resource:verb` action list). */
  private async seedPermissions() {
    for (const p of PERMISSIONS) {
      await this.prisma.permission.upsert({
        where: { key: p.key },
        update: { resource: p.resource, action: p.action, description: p.description },
        create: { key: p.key, resource: p.resource, action: p.action, description: p.description },
      });
    }
    this.logger.log(`Permissions: ${PERMISSIONS.length}`);
  }

  /** Upsert the staff roles and (re)wire their permission sets. */
  private async seedRoles() {
    for (const name of Object.values(RoleName)) {
      // Moderator is the least-privileged staff role, so it is the default for
      // newly invited staff. An admin can move this flag from the console.
      const isDefault = name === RoleName.MODERATOR;
      const role = await this.prisma.role.upsert({
        where: { name },
        update: { description: ROLE_DESCRIPTIONS[name], isDefault },
        create: { name, description: ROLE_DESCRIPTIONS[name], isDefault },
      });

      const keys = ROLE_PERMISSIONS[name];
      const permissions = await this.prisma.permission.findMany({
        where: { key: { in: keys } },
        select: { id: true },
      });

      await this.prisma.$transaction([
        this.prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
        this.prisma.rolePermission.createMany({
          data: permissions.map((p) => ({ roleId: role.id, permissionId: p.id })),
          skipDuplicates: true,
        }),
      ]);

      this.logger.log(`Role: ${name} [${keys.length} permissions]`);
    }
  }

  private async seedUsers() {
    for (const account of SEED_USERS) {
      const hashedPassword = await bcrypt.hash(account.password, 10);

      await this.prisma.user.upsert({
        where: { email: account.email },
        update: {
          name: account.name,
          password: hashedPassword,
          privileges: account.privileges,
        },
        create: {
          email: account.email,
          password: hashedPassword,
          name: account.name,
          privileges: account.privileges,
        },
      });

      this.logger.log(`User: ${account.email} [${account.roles.join(',')}]`);
    }
  }

  /** Connect each seed user to their role(s) via user_roles. */
  private async assignRoles() {
    for (const account of SEED_USERS) {
      const user = await this.prisma.user.findUnique({ where: { email: account.email } });
      if (!user) continue;

      const roles = await this.prisma.role.findMany({
        where: { name: { in: account.roles } },
        select: { id: true, name: true },
      });
      if (roles.length === 0) continue;

      for (const role of roles) {
        await this.prisma.userRole.upsert({
          where: { userId_roleId: { userId: user.id, roleId: role.id } },
          create: { userId: user.id, roleId: role.id },
          update: {},
        });
      }

      this.logger.log(`Assigned [${roles.map((r) => r.name).join(', ')}] to ${user.email}`);
    }
  }
}
