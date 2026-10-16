import type { EventEmitter2 } from '@nestjs/event-emitter';

export interface EmittedEvent {
  event: string;
  payload: unknown;
}

/** `EventEmitter2` spy: `emit` / `emitAsync` are recorded, nothing is delivered. */
export function createEventsSpy() {
  const emitted: EmittedEvent[] = [];
  const record = (event: string, payload: unknown) => {
    emitted.push({ event, payload });
  };
  const spy = {
    emitted,
    emit: jest.fn((event: string, payload?: unknown) => (record(event, payload), true)),
    emitAsync: jest.fn(async (event: string, payload?: unknown) => (record(event, payload), [])),
    on: jest.fn(),
    named: (event: string) => emitted.filter((e) => e.event === event),
  };
  return spy as typeof spy & EventEmitter2;
}
