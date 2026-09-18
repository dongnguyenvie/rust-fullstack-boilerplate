import { Global, Module } from '@nestjs/common';
import { PubSubService } from './pubsub.service';

/** Redis-backed pub/sub shared by every subscription (NOL-34); global so feature modules just inject `PubSubService`. */
@Global()
@Module({ providers: [PubSubService], exports: [PubSubService] })
export class PubSubModule {}
