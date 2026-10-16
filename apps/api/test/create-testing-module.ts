import { Test, type TestingModule } from '@nestjs/testing';
import type { InjectionToken, ModuleMetadata, Provider } from '@nestjs/common';

export interface ProviderOverride {
  token: InjectionToken;
  useValue: unknown;
}

/**
 * Unit-test module: `providers` are the classes under test, `overrides` replace their
 * dependencies by token (`{ token: PrismaService, useValue: createPrismaMock() }`).
 * Overrides are registered as plain providers, so no real dependency is ever constructed.
 */
export async function createTestingModule(
  providers: Provider[],
  overrides: ProviderOverride[] = [],
  metadata: Omit<ModuleMetadata, 'providers'> = {},
): Promise<TestingModule> {
  return Test.createTestingModule({
    ...metadata,
    providers: [...providers, ...overrides.map((o) => ({ provide: o.token, useValue: o.useValue }))],
  }).compile();
}
