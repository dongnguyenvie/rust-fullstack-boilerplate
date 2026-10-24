import { getQueueToken } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QUEUES } from '@jobs/contracts';
import { SupportProducer } from '@jobs/producers';
import { createConfigFake, createQueueFake, createTestingModule, type QueueFake } from '@test/index';
import { SupportMailService } from './support-mail.service';

describe('SupportMailService', () => {
  let service: SupportMailService;
  let queue: QueueFake;
  let config: Record<string, unknown>;
  const request = {
    category: 'BUG',
    message: 'It crashes',
    appVersion: '1.0.0',
    platform: 'IOS',
    locale: 'vi',
    requesterEmail: 'm@example.test',
  };

  beforeEach(async () => {
    queue = createQueueFake();
    config = { publicWebUrl: 'https://heartflint.test', 'mail.supportInbox': 'support@heartflint.test' };
    const module = await createTestingModule(
      [SupportMailService, SupportProducer],
      [
        { token: getQueueToken(QUEUES.support.name), useValue: queue },
        { token: ConfigService, useValue: createConfigFake(config) },
      ],
    );
    service = module.get(SupportMailService);
  });

  it('APP-19: queues the inbox copy and the requester acknowledgement in their language', async () => {
    await service.requestReceived(request);

    expect(queue.jobs).toEqual([
      {
        name: QUEUES.support.jobs.sendEmail,
        data: {
          template: 'support-request-received',
          to: 'support@heartflint.test',
          props: expect.objectContaining({
            audience: 'inbox',
            requesterEmail: 'm@example.test',
            adminUrl: 'https://heartflint.test/admin/support',
          }),
        },
      },
      {
        name: QUEUES.support.jobs.sendEmail,
        data: {
          template: 'support-request-received',
          to: 'm@example.test',
          props: { audience: 'member', category: 'BUG', message: 'It crashes', locale: 'vi' },
        },
      },
    ]);
  });

  it('skips the inbox copy without SUPPORT_INBOX_EMAIL and the acknowledgement without an address', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    delete config['mail.supportInbox'];
    await service.requestReceived({ ...request, requesterEmail: null });
    expect(queue.addBulk).not.toHaveBeenCalled();
  });

  it('APP-19: queues the reply with the note and the original message, English by default', async () => {
    await service.reply('m@example.test', 'Fixed', 'It crashes', null);
    expect(queue.jobs).toEqual([
      {
        name: QUEUES.support.jobs.sendEmail,
        data: {
          template: 'support-request-reply',
          to: 'm@example.test',
          props: { note: 'Fixed', originalMessage: 'It crashes', locale: 'en' },
        },
      },
    ]);
  });

  it('APP-19: a failed enqueue is logged and never fails the mutation', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    queue.addBulk.mockRejectedValueOnce(new Error('redis down'));
    await expect(service.reply('m@example.test', 'Fixed', 'It crashes', 'en')).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });
});
