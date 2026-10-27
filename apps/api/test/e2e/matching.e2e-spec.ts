import { bootApp, type E2eApp } from './support/app';
import { createActiveMember } from './support/onboarding';

const SWIPE = `mutation($input: SwipeInput!) { swipe(input: $input) { swipe { action } match { matchId conversationId } } }`;
const SEND = `mutation($input: SendMessageInput!) { sendMessage(input: $input) { message { id text conversationId senderId mine } } }`;
const ADDED = `subscription($input: MessageAddedInput!) { messageAdded(input: $input) { message { id text conversationId senderId mine } } }`;

// Ho Chi Minh City; every spec file uses its own city so members of earlier files never reach this deck.
const HCMC = { lat: 10.7769, lng: 106.7009 };

describe('e2e: mutual like, one match, live chat (ENG-455)', () => {
  let app: E2eApp;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('creates exactly one match on a mutual like and pushes messageAdded over graphql-ws', async () => {
    const a = await createActiveMember(app, 'match-a', {
      firstName: 'An',
      birthday: '1995-03-10',
      gender: 'MAN',
      interestedIn: ['WOMAN'],
      ...HCMC,
    });
    const b = await createActiveMember(app, 'match-b', {
      firstName: 'Binh',
      birthday: '1996-07-21',
      gender: 'WOMAN',
      interestedIn: ['MAN'],
      ...HCMC,
    });

    const deck = await a.client.ok(`query { discoveryDeck(input: { first: 10 }) { cards { userId } } }`);
    expect(deck.discoveryDeck.cards.map((c: { userId: string }) => c.userId)).toContain(b.client.userId);

    const first = await a.client.ok(SWIPE, { input: { action: 'LIKE', targetId: b.client.userId } });
    expect(first.swipe.match).toBeNull();
    const pair = {
      userLowId: { in: [a.client.userId!, b.client.userId!] },
      userHighId: { in: [a.client.userId!, b.client.userId!] },
    };
    expect(await app.prisma.match.count({ where: pair })).toBe(0);

    const second = await b.client.ok(SWIPE, { input: { action: 'LIKE', targetId: a.client.userId } });
    const match = second.swipe.match;
    expect(match).toMatchObject({ matchId: expect.any(String), conversationId: expect.any(String) });

    // Liking again changes nothing: still one match, one conversation.
    await b.client.request(SWIPE, { input: { action: 'LIKE', targetId: a.client.userId } });
    expect(await app.prisma.match.count({ where: pair })).toBe(1);

    const conversationId = match.conversationId as string;
    const live = b.client.subscribe(ADDED, { input: { conversationId } });
    // graphql-ws acknowledges the socket before the subscription is registered server side; give it a beat.
    await new Promise((resolve) => setTimeout(resolve, 500));

    const sent = await a.client.ok(SEND, {
      input: { conversationId, clientMessageId: 'e2e-1', text: 'Hello from An' },
    });
    expect(sent.sendMessage.message).toMatchObject({ text: 'Hello from An', conversationId, mine: true });

    const pushed = await live.next(1);
    expect((pushed as any).messageAdded.message).toMatchObject({
      id: sent.sendMessage.message.id,
      text: 'Hello from An',
      conversationId,
      senderId: a.client.userId,
      mine: false,
    });
    live.dispose();
  });
});
