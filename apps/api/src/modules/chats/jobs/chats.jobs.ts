/**
 * ENG-102, ENG-476: the `chats` queue (video call ring timeout and time limit, CHA-110,
 * CHA-113), its job and payload; worker `./chats.processor.ts`.
 */
export const CHATS_QUEUE = 'chats';

export const CHATS_JOBS = {
  callTimeout: 'chats.call-timeout',
} as const;

/** Delayed `chats.call-timeout` job: re-checks the call when it runs. */
export interface CallTimeoutJob {
  callId: string;
  /** `ring`: still ringing after 30 s → MISSED; `limit`: still ongoing after 2 h → ENDED. */
  kind: 'ring' | 'limit';
}

export type ChatsJob = CallTimeoutJob;
