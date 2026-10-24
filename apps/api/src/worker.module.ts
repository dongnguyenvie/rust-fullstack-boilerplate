import { Module } from '@nestjs/common';
import { PubSubModule } from '@core/graphql/pubsub.module';
import { ProcessorsModule } from '@jobs/processors/processors.module';
import { BASE_MODULES, FEATURE_MODULES } from './feature-modules';

/**
 * ENG-488: the worker process (`src/worker.ts`). `AppModule` without GraphQL and HTTP: the domain modules,
 * and every lane and schedule. ProcessorsModule is imported whatever JOBS_WORKERS says: that switch only
 * takes the workers out of the API.
 */
@Module({
  imports: [
    ...BASE_MODULES,
    // Subscription events a handler publishes (a call timing out) reach sockets on the API instances.
    PubSubModule,
    ...FEATURE_MODULES,
    ProcessorsModule,
  ],
})
export class WorkerModule {}
