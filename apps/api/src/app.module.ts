import '@shared/enums/register-graphql-enums';

import { Module } from '@nestjs/common';
import { ConditionalModule } from '@nestjs/config';
import { ProcessorsModule } from '@jobs/processors/processors.module';
import { GraphqlModule } from '@core/graphql/graphql.module';
import { AppController } from './app.controller';
import { BASE_MODULES, FEATURE_MODULES } from './feature-modules';

@Module({
  imports: [
    ...BASE_MODULES,
    GraphqlModule,
    ...FEATURE_MODULES,
    // ENG-487: every worker and schedule; imported here once. ENG-488: JOBS_WORKERS=off leaves them to
    // `src/worker.ts` processes; this instance still enqueues through the producers of JobsModule.
    ConditionalModule.registerWhen(ProcessorsModule, (env) => env.JOBS_WORKERS !== 'off'),
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
