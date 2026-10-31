import { conversations, matchConversation } from '~/core/api/__generated__/member/chats/chats';
import type { MatchModel } from '~/core/api/__generated__/member/models';
import type { MatchItem } from '../matches-types';

/** The match API does not carry the conversation: the chat inbox is read page by page, at most this many. */
const INBOX_PAGE = 50;
const INBOX_PAGES = 4;

/** A match with its conversation id and last message from the chat inbox (null when it has none yet). */
export async function withConversations(matches: MatchModel[]): Promise<MatchItem[]> {
  const byMatch = new Map<string, { id: string; lastMessage: MatchItem['lastMessage'] }>();
  try {
    let after: string | undefined;
    for (let page = 0; page < INBOX_PAGES; page += 1) {
      const { data, pageInfo } = await conversations({ first: INBOX_PAGE, ...(after ? { after } : {}) });
      for (const conversation of data ?? []) {
        byMatch.set(conversation.matchId, {
          id: conversation.id,
          lastMessage: conversation.lastMessage ?? null,
        });
      }
      if (!pageInfo.hasNextPage || !pageInfo.endCursor) break;
      after = pageInfo.endCursor;
    }
  } catch {
    // Without the inbox the tiles open the match page instead of the chat.
  }
  return matches.map((match) => ({
    ...match,
    conversationId: byMatch.get(match.id)?.id ?? null,
    lastMessage: byMatch.get(match.id)?.lastMessage ?? null,
  }));
}

/** One match with its conversation (the conversation of a match that ended is gone: null). */
export async function withConversation(match: MatchModel): Promise<MatchItem> {
  try {
    const summary = await matchConversation(match.id);
    return {
      ...match,
      conversationId: summary.conversationId ?? null,
      lastMessage: summary.lastMessage ?? null,
    };
  } catch {
    // The match shows without its conversation.
    return { ...match, conversationId: null, lastMessage: null };
  }
}
