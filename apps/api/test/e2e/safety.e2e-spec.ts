import { bootApp, type E2eApp } from './support/app';
import { createActiveMember } from './support/onboarding';

const SWIPE = `mutation($input: SwipeInput!) { swipe(input: $input) { match { conversationId } } }`;
const REPORT = `mutation($input: ReportUserInput!) { reportUser(input: $input) { ok } }`;
const BLOCK = `mutation($input: BlockUserInput!) { blockUser(input: $input) { ok } }`;
const DECK = `query { discoveryDeck(input: { first: 20 }) { cards { userId } } }`;
const CONVERSATION = `query($input: ConversationInput!) { conversation(input: $input) { conversation { id } } }`;

// Da Nang, away from the other spec files' cities.
const DA_NANG = { lat: 16.0544, lng: 108.2022 };

describe('e2e: report and block (ENG-456)', () => {
  let app: E2eApp;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('drops a blocked member from the deck and makes the shared conversation NOT_FOUND', async () => {
    const persona = (firstName: string, gender: 'MAN' | 'WOMAN', interestedIn: Array<'MAN' | 'WOMAN'>) => ({
      firstName,
      birthday: '1994-11-05',
      gender,
      interestedIn,
      ...DA_NANG,
    });
    const reporter = await createActiveMember(app, 'safe-reporter', persona('Khoa', 'MAN', ['WOMAN']));
    const matched = await createActiveMember(app, 'safe-matched', persona('Lan', 'WOMAN', ['MAN']));
    const stranger = await createActiveMember(app, 'safe-stranger', persona('Mai', 'WOMAN', ['MAN']));

    // reporter and `matched` match and have a conversation.
    await reporter.client.ok(SWIPE, { input: { action: 'LIKE', targetId: matched.client.userId } });
    const made = await matched.client.ok(SWIPE, {
      input: { action: 'LIKE', targetId: reporter.client.userId },
    });
    const conversationId = made.swipe.match.conversationId as string;
    await reporter.client.ok(CONVERSATION, { input: { conversationId } });

    // `stranger` is still in the reporter's deck.
    const ids = async (member: typeof reporter) =>
      (await member.client.ok(DECK)).discoveryDeck.cards.map((c: { userId: string }) => c.userId);
    expect(await ids(reporter)).toContain(stranger.client.userId);

    // Report + block the stranger from the profile: gone from the deck, and the reporter is gone from theirs.
    await reporter.client.ok(REPORT, {
      input: {
        userId: stranger.client.userId,
        reason: 'SPAM_SCAM',
        context: 'PROFILE',
        details: 'e2e report',
      },
    });
    await reporter.client.ok(BLOCK, { input: { userId: stranger.client.userId } });
    expect(await ids(reporter)).not.toContain(stranger.client.userId);
    expect(await ids(stranger)).not.toContain(reporter.client.userId);
    expect(
      await app.prisma.report.count({
        where: { reporterId: reporter.client.userId!, reportedId: stranger.client.userId! },
      }),
    ).toBe(1);

    // Report + block the matched member from the chat: the conversation is NOT_FOUND for both sides.
    await reporter.client.ok(REPORT, {
      input: { userId: matched.client.userId, reason: 'HARASSMENT', context: 'CHAT', conversationId },
    });
    await reporter.client.ok(BLOCK, { input: { userId: matched.client.userId } });
    expect(await reporter.client.errorCode(CONVERSATION, { input: { conversationId } })).toBe('NOT_FOUND');
    expect(await matched.client.errorCode(CONVERSATION, { input: { conversationId } })).toBe('NOT_FOUND');
    expect(await ids(reporter)).not.toContain(matched.client.userId);
  });
});
