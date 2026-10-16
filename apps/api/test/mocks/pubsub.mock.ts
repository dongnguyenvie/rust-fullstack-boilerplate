import type { PubSubService } from '@core/graphql/pubsub.service';

export interface PublishedEvent {
  topic: string;
  payload: unknown;
}

/** `PubSubService` fake: records `publish` calls; `asyncIterator` yields nothing. */
export function createPubSubFake() {
  const published: PublishedEvent[] = [];
  const fake = {
    published,
    publish: jest.fn(async (topic: string, payload: unknown) => {
      published.push({ topic, payload });
    }),
    asyncIterator: jest.fn(() => ({ next: async () => ({ done: true, value: undefined }) })),
    on: (topic: string) => published.filter((p) => p.topic === topic),
  };
  return fake as typeof fake & PubSubService;
}
