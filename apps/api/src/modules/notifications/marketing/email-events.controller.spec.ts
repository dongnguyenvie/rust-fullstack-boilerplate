import { Readable } from 'node:stream';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MarketingConsentSource, MarketingErrorCode } from '@repo/core';
import type { Request } from 'express';
import { createConfigFake, createTestingModule } from '@test/index';
import { EmailEventsController } from './email-events.controller';
import { MarketingConsentService } from './marketing-consent.service';
import { MarketingError } from './marketing.errors';
import { SesSnsAdapter, type SnsEnvelope } from './ses-sns.adapter';

const SECRET = 'webhook-secret';
const META = { ip: '203.0.113.7', userAgent: 'jest' };

const asRequest = (body: unknown) => ({ body, readable: false }) as unknown as Request;
const streamRequest = (raw: string) =>
  Object.assign(Readable.from([Buffer.from(raw)]), { body: undefined }) as unknown as Request;

describe('EmailEventsController', () => {
  let controller: EmailEventsController;
  let consent: { unsubscribe: jest.Mock; handleProviderEvent: jest.Mock };
  let ses: { enabled: boolean; verify: jest.Mock; confirmSubscription: jest.Mock; toEvents: jest.Mock };

  async function build(values: Record<string, unknown> = { 'mail.webhookSecret': SECRET }) {
    const module = await createTestingModule(
      [EmailEventsController],
      [
        { token: MarketingConsentService, useValue: consent },
        { token: SesSnsAdapter, useValue: ses },
        { token: ConfigService, useValue: createConfigFake(values) },
      ],
    );
    return module.get(EmailEventsController);
  }

  beforeEach(async () => {
    consent = { unsubscribe: jest.fn().mockResolvedValue(true), handleProviderEvent: jest.fn() };
    ses = {
      enabled: true,
      verify: jest.fn().mockResolvedValue(true),
      confirmSubscription: jest.fn(),
      toEvents: jest.fn().mockReturnValue([]),
    };
    controller = await build();
  });

  describe('POST /email/unsubscribe (MKT-14)', () => {
    it('MKT-14: one-click unsubscribes with source ONE_CLICK and an empty body', async () => {
      expect(await controller.oneClick('tok', META)).toBe('');
      expect(consent.unsubscribe).toHaveBeenCalledWith('tok', MarketingConsentSource.ONE_CLICK, META);
    });

    it('MKT-16: an invalid token is a 401', async () => {
      consent.unsubscribe.mockRejectedValue(new MarketingError(MarketingErrorCode.INVALID_UNSUBSCRIBE_TOKEN));
      await expect(controller.oneClick(undefined, META)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(consent.unsubscribe).toHaveBeenCalledWith('', MarketingConsentSource.ONE_CLICK, META);
    });

    it('MKT-14: other errors propagate', async () => {
      consent.unsubscribe.mockRejectedValue(new Error('db down'));
      await expect(controller.oneClick('tok', META)).rejects.toThrow('db down');
    });
  });

  describe('POST /email/events (MKT-17)', () => {
    it('MKT-17: passes each well-formed event to the consent service', async () => {
      const body = [
        { type: 'bounce', email: 'a@x.com' },
        { type: 'open', messageId: '<m1>', email: null },
        { type: 'delivered', email: 'a@x.com' },
        { type: 'bounce', email: 42 },
        { type: 'open', messageId: 7 },
        null,
        'bounce',
      ];
      expect(await controller.events(SECRET, body)).toEqual({});
      expect(consent.handleProviderEvent.mock.calls).toEqual([[body[0]], [body[1]]]);
    });

    it('MKT-17: accepts a single event object', async () => {
      await controller.events(SECRET, { type: 'complaint', email: 'a@x.com' });
      expect(consent.handleProviderEvent).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['missing header', undefined],
      ['wrong secret', 'wrong-secret!!'],
      ['wrong length', 'x'],
    ])('MKT-17: refuses a %s with 401', async (_label, secret) => {
      await expect(controller.events(secret, { type: 'bounce', email: 'a@x.com' })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(consent.handleProviderEvent).not.toHaveBeenCalled();
    });

    it('MKT-17: refuses everything when no webhook secret is configured', async () => {
      controller = await build({});
      await expect(controller.events('', {})).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(controller.events('anything', {})).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('POST /email/events/ses (MKT-20)', () => {
    const envelope = { Type: 'Notification', TopicArn: 't', Message: '{}' } as SnsEnvelope;

    it('MKT-20: refuses when SES is not configured', async () => {
      ses.enabled = false;
      await expect(controller.sesEvents(asRequest(envelope))).rejects.toBeInstanceOf(UnauthorizedException);
      expect(ses.verify).not.toHaveBeenCalled();
    });

    it('MKT-20: refuses a bad signature', async () => {
      ses.verify.mockResolvedValue(false);
      await expect(controller.sesEvents(asRequest(envelope))).rejects.toBeInstanceOf(UnauthorizedException);
      expect(ses.toEvents).not.toHaveBeenCalled();
    });

    it('MKT-20: a Notification maps to provider events', async () => {
      const events = [{ type: 'bounce', email: 'a@x.com', messageId: '<m>' }];
      ses.toEvents.mockReturnValue(events);
      expect(await controller.sesEvents(asRequest(envelope))).toEqual({});
      expect(ses.verify).toHaveBeenCalledWith(envelope);
      expect(consent.handleProviderEvent).toHaveBeenCalledWith(events[0]);
    });

    it('MKT-20: a SubscriptionConfirmation is confirmed', async () => {
      const confirm = { ...envelope, Type: 'SubscriptionConfirmation' };
      await controller.sesEvents(asRequest(confirm));
      expect(ses.confirmSubscription).toHaveBeenCalledWith(confirm);
      expect(ses.toEvents).not.toHaveBeenCalled();
    });

    it('MKT-20: an UnsubscribeConfirmation is acknowledged and ignored', async () => {
      await controller.sesEvents(asRequest({ ...envelope, Type: 'UnsubscribeConfirmation' }));
      expect(ses.confirmSubscription).not.toHaveBeenCalled();
      expect(ses.toEvents).not.toHaveBeenCalled();
    });

    it('MKT-20: reads a text/plain JSON body given as a string', async () => {
      await controller.sesEvents(asRequest(JSON.stringify(envelope)));
      expect(ses.verify).toHaveBeenCalledWith(envelope);
    });

    it('MKT-20: reads the raw stream when no parser ran', async () => {
      await controller.sesEvents(streamRequest(JSON.stringify(envelope)));
      expect(ses.verify).toHaveBeenCalledWith(envelope);
    });

    it.each([
      ['invalid JSON', asRequest('{nope')],
      ['a JSON scalar', asRequest('42')],
      ['an empty body', asRequest(undefined)],
      ['a stream over 256 KiB', streamRequest('x'.repeat(256 * 1024 + 1))],
    ])('MKT-20: refuses %s with 401', async (_label, req) => {
      await expect(controller.sesEvents(req)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(ses.verify).not.toHaveBeenCalled();
    });
  });
});
