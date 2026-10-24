/**
 * Job names are strings that live in Redis, so a typo is not a compile error — it is a job that
 * silently never gets consumed. Each module declares its queue name, job names and payloads once
 * in `<module>/jobs/<queue>.jobs.ts` (ENG-476), so the producer and the processor cannot drift
 * apart. One queue per module, many job names within it: `<queue>.<job>`.
 */
export type JobName = `${string}.${string}`;

/**
 * ENG-102: a custom job id is `<queue>:<job>:<entity>` (BullMQ allows a colon
 * only in exactly that three-part shape). `entity` joins the parts with `-` and
 * is the dedupe key: the same entity never queues the same job twice.
 */
export function jobId(name: JobName, ...entity: (string | number)[]): string {
  const [queue, job] = name.split('.');
  return `${queue}:${job}:${entity.map((part) => String(part).replaceAll(':', '-')).join('-')}`;
}
