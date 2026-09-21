import { Injectable } from '@nestjs/common';

/**
 * P2.1: answers whether two members are a blocked pair, in either direction.
 * Profiles, discovery, matches and chats ask through this token; the safety
 * module's `SafetyBlockChecker` is bound in `ProfilesModule`; `NoBlockChecker` is a stand-in.
 */
export const BLOCK_CHECKER = Symbol('BLOCK_CHECKER');

export interface BlockChecker {
  /** The subset of `userIds` that `viewerId` blocked or was blocked by. One query for the whole batch. */
  blockedAmong(viewerId: string, userIds: string[]): Promise<Set<string>>;
}

@Injectable()
export class NoBlockChecker implements BlockChecker {
  async blockedAmong(): Promise<Set<string>> {
    return new Set();
  }
}
