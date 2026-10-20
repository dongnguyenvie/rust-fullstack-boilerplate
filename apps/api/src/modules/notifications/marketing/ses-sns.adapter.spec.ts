import { createSign, generateKeyPairSync } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { createConfigFake, createTestingModule } from '@test/index';
import { SesSnsAdapter, type SnsEnvelope } from './ses-sns.adapter';

const TOPIC = 'arn:aws:sns:ap-southeast-1:123456789012:ses-events';
const CERT_URL = 'https://sns.ap-southeast-1.amazonaws.com/SimpleNotificationService-abc.pem';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM = publicKey.export({ type: 'spki', format: 'pem' }).toString();

const SIGNED: Record<string, (keyof SnsEnvelope)[]> = {
  Notification: ['Message', 'MessageId', 'Subject', 'Timestamp', 'TopicArn', 'Type'],
  SubscriptionConfirmation: [
    'Message',
    'MessageId',
    'SubscribeURL',
    'Timestamp',
    'Token',
    'TopicArn',
    'Type',
  ],
};

function signed(fields: Partial<SnsEnvelope> = {}, version = '1'): SnsEnvelope {
  const envelope = {
    Type: 'Notification',
    MessageId: 'sns-1',
    TopicArn: TOPIC,
    Message: '{}',
    Timestamp: '2026-03-15T09:00:00.000Z',
    SignatureVersion: version,
    SigningCertURL: CERT_URL,
    Signature: '',
    ...fields,
  } as SnsEnvelope;
  const payload = (SIGNED[envelope.Type] ?? SIGNED.Notification!)
    .filter((k) => envelope[k] != null)
    .map((k) => `${k}\n${envelope[k]}\n`)
    .join('');
  envelope.Signature = createSign(version === '1' ? 'RSA-SHA1' : 'RSA-SHA256')
    .update(payload, 'utf8')
    .sign(privateKey, 'base64');
  return envelope;
}

const notification = (message: unknown) =>
  ({ Type: 'Notification', Message: JSON.stringify(message) }) as SnsEnvelope;

async function adapterWith(topics?: string[]) {
  const values = topics ? { 'mail.sesSnsTopicArns': topics } : {};
  const module = await createTestingModule(
    [SesSnsAdapter],
    [{ token: ConfigService, useValue: createConfigFake(values) }],
  );
  return module.get(SesSnsAdapter);
}

describe('SesSnsAdapter (MKT-20)', () => {
  let adapter: SesSnsAdapter;
  let fetchSpy: jest.SpiedFunction<typeof fetch>;

  beforeEach(async () => {
    adapter = await adapterWith([TOPIC]);
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(PEM, { status: 200 }));
  });

  afterEach(() => fetchSpy.mockRestore());

  it('MKT-20: is disabled when no topic is configured', async () => {
    expect((await adapterWith()).enabled).toBe(false);
    expect(adapter.enabled).toBe(true);
  });

  describe('verify', () => {
    it.each(['1', '2'])(
      'MKT-20: accepts a valid SignatureVersion %s signature from an allowed topic',
      async (version) => {
        expect(await adapter.verify(signed({}, version))).toBe(true);
        expect(fetchSpy).toHaveBeenCalledWith(CERT_URL, expect.anything());
      },
    );

    it('MKT-20: accepts a signed SubscriptionConfirmation', async () => {
      const envelope = signed({
        Type: 'SubscriptionConfirmation',
        Token: 't',
        SubscribeURL: 'https://sns.ap-southeast-1.amazonaws.com/?Action=Confirm',
      });
      expect(await adapter.verify(envelope)).toBe(true);
    });

    it('MKT-20: caches the signing certificate per URL', async () => {
      await adapter.verify(signed());
      await adapter.verify(signed({ MessageId: 'sns-2' }));
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('MKT-20: rejects a tampered message', async () => {
      expect(await adapter.verify({ ...signed(), Message: '{"eventType":"Bounce"}' })).toBe(false);
    });

    it.each([
      ['a topic not in SES_SNS_TOPIC_ARNS', { TopicArn: 'arn:aws:sns:ap-southeast-1:1:other' }],
      ['an unknown Type', { Type: 'Bogus' }],
      ['a non-SNS cert host', { SigningCertURL: 'https://evil.example.com/cert.pem' }],
      [
        'a look-alike cert host',
        { SigningCertURL: 'https://sns.ap-southeast-1.amazonaws.com.evil.com/cert.pem' },
      ],
      ['an http cert URL', { SigningCertURL: 'http://sns.ap-southeast-1.amazonaws.com/cert.pem' }],
      ['a cert URL not ending .pem', { SigningCertURL: 'https://sns.ap-southeast-1.amazonaws.com/cert.txt' }],
      ['an unparseable cert URL', { SigningCertURL: 'not a url' }],
      ['an unknown SignatureVersion', { SignatureVersion: '3' }],
    ])('MKT-20: rejects %s without fetching', async (_label, fields) => {
      expect(await adapter.verify({ ...signed(), ...fields } as SnsEnvelope)).toBe(false);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('MKT-20: rejects a non-object envelope', async () => {
      expect(await adapter.verify(null as never)).toBe(false);
    });

    it('MKT-20: rejects when the certificate cannot be fetched', async () => {
      fetchSpy.mockResolvedValue(new Response('nope', { status: 404 }));
      expect(await adapter.verify(signed())).toBe(false);
      fetchSpy.mockRejectedValue(new Error('network'));
      expect(await adapter.verify(signed())).toBe(false);
    });
  });

  describe('confirmSubscription', () => {
    it('MKT-20: GETs the SNS SubscribeURL', async () => {
      const url = 'https://sns.ap-southeast-1.amazonaws.com/?Action=ConfirmSubscription&Token=t';
      await adapter.confirmSubscription({ ...signed(), SubscribeURL: url });
      expect(fetchSpy).toHaveBeenCalledWith(url, expect.anything());
    });

    it.each([undefined, 'https://evil.example.com/confirm'])(
      'MKT-20: never calls a missing or foreign SubscribeURL (%s)',
      async (url) => {
        await adapter.confirmSubscription({ ...signed(), SubscribeURL: url });
        expect(fetchSpy).not.toHaveBeenCalled();
      },
    );
  });

  describe('toEvents', () => {
    it('MKT-20: a permanent bounce gives one bounce per recipient, message id in angle brackets', () => {
      const events = adapter.toEvents(
        notification({
          eventType: 'Bounce',
          mail: { commonHeaders: { messageId: ' abc@mail ' } },
          bounce: {
            bounceType: 'Permanent',
            bouncedRecipients: [
              { emailAddress: ' a@x.com ' },
              { emailAddress: '' },
              {},
              { emailAddress: 'b@x.com' },
            ],
          },
        }),
      );
      expect(events).toEqual([
        { type: 'bounce', email: 'a@x.com', messageId: '<abc@mail>' },
        { type: 'bounce', email: 'b@x.com', messageId: '<abc@mail>' },
      ]);
    });

    it('MKT-20: a transient bounce maps to nothing', () => {
      expect(
        adapter.toEvents(notification({ notificationType: 'Bounce', bounce: { bounceType: 'Transient' } })),
      ).toEqual([]);
    });

    it('MKT-20: a complaint (identity notification) gives one complaint per recipient', () => {
      const events = adapter.toEvents(
        notification({
          notificationType: 'Complaint',
          mail: { commonHeaders: { messageId: '<abc@mail>' } },
          complaint: { complainedRecipients: [{ emailAddress: 'a@x.com' }] },
        }),
      );
      expect(events).toEqual([{ type: 'complaint', email: 'a@x.com', messageId: '<abc@mail>' }]);
      expect(adapter.toEvents(notification({ notificationType: 'Complaint' }))).toEqual([]);
    });

    it('MKT-20: an open needs a message id', () => {
      expect(
        adapter.toEvents(notification({ eventType: 'Open', mail: { commonHeaders: { messageId: 'abc' } } })),
      ).toEqual([{ type: 'open', messageId: '<abc>' }]);
      expect(adapter.toEvents(notification({ eventType: 'Open' }))).toEqual([]);
    });

    it('MKT-20: other events and bad JSON map to nothing', () => {
      expect(adapter.toEvents(notification({ eventType: 'Delivery' }))).toEqual([]);
      expect(adapter.toEvents({ Message: '{not json' } as SnsEnvelope)).toEqual([]);
    });
  });
});
