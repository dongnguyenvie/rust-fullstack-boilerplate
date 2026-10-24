import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PassportService } from '@modules/users';
import { SUBSCRIPTION_EVENTS, type SubscriptionEvent } from './subscriptions.events';

/** DIS-115: the end of the last paid plan sends a passporting member home (passport is users data). */
@Injectable()
export class SubscriptionsPassportListener {
  constructor(private readonly passport: PassportService) {}

  @OnEvent(SUBSCRIPTION_EVENTS.ended)
  onSubscriptionEnded(event: SubscriptionEvent): Promise<void> {
    return this.passport.onSubscriptionEnded(event);
  }
}
