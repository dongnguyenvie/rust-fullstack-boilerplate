import type { MemberPrincipal } from '@core/auth/principals';
import type { MatchModel } from '@modules/matches/dtos/match.dto';
import type { SwipeMatch } from '@modules/swipes/dtos/swipe.dto';
import { ChatsMatchResolver, ChatsSwipeMatchResolver } from './chats-match.resolver';
import type { ChatsService } from './chats.service';

const user = { id: 'user-1' } as MemberPrincipal;

describe('ChatsMatchResolver (MAT-21, MAT-10)', () => {
  const chats = { conversationForMatch: jest.fn(), matchSummary: jest.fn() };
  const service = chats as unknown as ChatsService;

  it('resolves the conversation id, last message and unread count of a match as the viewer', async () => {
    const resolver = new ChatsMatchResolver(service);
    const match = { id: 'match-1' } as MatchModel;
    chats.conversationForMatch.mockResolvedValue('conv-1');
    chats.matchSummary.mockResolvedValue({ lastMessage: { id: 'm1' }, unreadCount: 4 });
    await expect(resolver.conversationId(user, match)).resolves.toBe('conv-1');
    await expect(resolver.lastMessage(user, match)).resolves.toEqual({ id: 'm1' });
    await expect(resolver.unreadCount(user, match)).resolves.toBe(4);
    expect(chats.conversationForMatch).toHaveBeenCalledWith('user-1', 'match-1');
    expect(chats.matchSummary).toHaveBeenCalledWith('user-1', 'match-1');
  });

  it('MAT-10: the swipe response opens the new match’s conversation', async () => {
    const resolver = new ChatsSwipeMatchResolver(service);
    chats.conversationForMatch.mockResolvedValue('conv-2');
    await expect(resolver.conversationId(user, { matchId: 'match-2' } as SwipeMatch)).resolves.toBe('conv-2');
    expect(chats.conversationForMatch).toHaveBeenCalledWith('user-1', 'match-2');
  });
});
