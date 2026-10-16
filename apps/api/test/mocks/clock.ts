export const TEST_NOW = new Date('2026-03-15T09:00:00.000Z');

/** Freezes `Date.now()` / `new Date()` with Jest fake timers (timers still advance via `jest.advanceTimersByTime`). Pair with `useRealClock()` in `afterEach`. */
export function useFixedClock(now: Date | string = TEST_NOW) {
  jest.useFakeTimers({ now: new Date(now), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  return {
    now: () => new Date(),
    advance: (ms: number) => jest.setSystemTime(Date.now() + ms),
    set: (to: Date | string) => jest.setSystemTime(new Date(to)),
  };
}

export function useRealClock() {
  jest.useRealTimers();
}
