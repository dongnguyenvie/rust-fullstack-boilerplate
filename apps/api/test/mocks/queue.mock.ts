export interface RecordedJob {
  name: string;
  data: unknown;
  opts?: Record<string, unknown>;
}

/** BullMQ `Queue` stand-in: records `add` / `addBulk` calls so a spec can assert what was enqueued. */
export class QueueFake {
  readonly jobs: RecordedJob[] = [];

  add = jest.fn(async (name: string, data: unknown, opts?: Record<string, unknown>) => {
    this.jobs.push({ name, data, opts });
    return { id: String(this.jobs.length), name, data, opts };
  });

  addBulk = jest.fn(async (jobs: RecordedJob[]) => {
    this.jobs.push(...jobs);
    return jobs.map((j, i) => ({ id: String(i), ...j }));
  });

  getJob = jest.fn(async () => undefined);
  remove = jest.fn(async () => 0);

  named(name: string) {
    return this.jobs.filter((j) => j.name === name);
  }
}

export const createQueueFake = () => new QueueFake();
