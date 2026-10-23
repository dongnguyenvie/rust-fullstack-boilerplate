import { BullModule } from '@nestjs/bullmq';
import type { DynamicModule } from '@nestjs/common';

const registered = new Set<string>();

/**
 * ENG-476: the owning module registers its queue with this (in its `imports`), instead of
 * `BullModule.registerQueue` directly, so infrastructure can list every queue without knowing
 * the modules (the e2e harness drains them on close).
 */
export function registerQueue(...names: string[]): DynamicModule {
  names.forEach((name) => registered.add(name));
  return BullModule.registerQueue(...names.map((name) => ({ name })));
}

/** Every queue registered so far (all of them once the app module is loaded). */
export function registeredQueueNames(): string[] {
  return [...registered];
}
