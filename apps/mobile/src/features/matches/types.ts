import type { MatchModel } from '@/core/api';

/** A match as the list shows it; `conversationId` is known once a swipe or the match payload carries it (MAT-11). */
export type Match = MatchModel & { conversationId?: string | null };
