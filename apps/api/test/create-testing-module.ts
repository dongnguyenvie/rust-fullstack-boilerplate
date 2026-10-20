import { Test, type TestingModule } from '@nestjs/testing';
import type { CanActivate, InjectionToken, ModuleMetadata, Provider, Type } from '@nestjs/common';
import { ConsentGuard, MemberAuthGuard } from '@core/guards/member-auth.guard';
import { OptionalMemberAuthGuard } from '@core/guards/optional-member-auth.guard';
import { PermissionsGuard } from '@core/guards/permissions.guard';
import { UnifiedAuthGuard } from '@core/guards/unified-auth.guard';
import { IdempotencyLockGuard } from '@core/decorators/idempotency-guard.decorator';
import { PublicRateLimitGuard } from '@core/rate-limit/public-rate-limit.guard';
import { AppStatusGuard } from '@modules/app-config/app-status.guard';

export interface ProviderOverride {
  token: InjectionToken;
  useValue: unknown;
}

/** Every guard the app applies: member, optional member, consent, staff (unified), permissions, app status, rate limit, idempotency. */
export const APP_GUARDS: Type<CanActivate>[] = [
  MemberAuthGuard,
  OptionalMemberAuthGuard,
  ConsentGuard,
  UnifiedAuthGuard,
  PermissionsGuard,
  AppStatusGuard,
  PublicRateLimitGuard,
  IdempotencyLockGuard,
];

export interface TestingModuleOptions {
  /** Keep the real guards (their dependencies must then be provided). Use in guard specs. */
  realGuards?: boolean;
  /** Replace one guard with your own fake; a boolean is a fixed `canActivate` result. Wins over the default pass-through. */
  guards?: Map<Type<CanActivate>, CanActivate | boolean> | Array<[Type<CanActivate>, CanActivate | boolean]>;
}

/** Guard fake that lets every request through. */
export const passThroughGuard: CanActivate = { canActivate: () => true };

/**
 * Unit-test module: `providers` are the classes under test, `overrides` replace their
 * dependencies by token (`{ token: PrismaService, useValue: createPrismaMock() }`).
 * Overrides are registered as plain providers, so no real dependency is ever constructed.
 *
 * App guards (`@MemberGuard()`, `@PoliciesGuard()`, ...) are replaced with pass-through fakes by default,
 * so resolvers decorated with them build without the guards' dependencies. Pass `{ realGuards: true }`
 * to keep them, or `{ guards: [[ConsentGuard, false]] }` to fake one differently.
 */
export async function createTestingModule(
  providers: Provider[],
  overrides: ProviderOverride[] = [],
  metadata: Omit<ModuleMetadata, 'providers'> = {},
  options: TestingModuleOptions = {},
): Promise<TestingModule> {
  const builder = Test.createTestingModule({
    ...metadata,
    providers: [...providers, ...overrides.map((o) => ({ provide: o.token, useValue: o.useValue }))],
  });

  const custom = new Map(options.guards ?? []);
  for (const guard of APP_GUARDS) {
    const fake = custom.get(guard);
    if (fake === undefined && options.realGuards) continue;
    builder
      .overrideGuard(guard)
      .useValue(typeof fake === 'boolean' ? { canActivate: () => fake } : (fake ?? passThroughGuard));
  }
  return builder.compile();
}
