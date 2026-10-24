import { ChatsProducer } from './chats.producer';
import { DiscoveryProducer } from './discovery.producer';
import { MailProducer } from './mail.producer';
import { MarketingProducer } from './marketing.producer';
import { MatchesProducer } from './matches.producer';
import { MetricsProducer } from './metrics.producer';
import { ModerationProducer } from './moderation.producer';
import { NotificationsProducer } from './notifications.producer';
import { SupportProducer } from './support.producer';
import { UsersProducer } from './users.producer';

export * from './enqueue';
export {
  ChatsProducer,
  DiscoveryProducer,
  MailProducer,
  MarketingProducer,
  MatchesProducer,
  MetricsProducer,
  ModerationProducer,
  NotificationsProducer,
  SupportProducer,
  UsersProducer,
};

/** Every producer; `JobsModule` provides and exports them all. */
export const PRODUCERS = [
  ChatsProducer,
  DiscoveryProducer,
  MailProducer,
  MarketingProducer,
  MatchesProducer,
  MetricsProducer,
  ModerationProducer,
  NotificationsProducer,
  SupportProducer,
  UsersProducer,
];
