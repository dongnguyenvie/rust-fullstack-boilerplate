import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Module } from '@core/s3/s3.module';
import { ModerationProcessor } from '@modules/@queue/moderation/moderation.processor';
import { QUEUE_NAMES } from '@modules/@queue/core';
import { AdminModule } from '../admin/admin.module';
import { ChatsModule } from '../chats/chats.module';
import { MatchesModule } from '../matches/matches.module';
import { PhotosModule } from '../photos/photos.module';
import { SafetyModule } from '../safety/safety.module';
import { PhotoScreeningProviderName } from './moderation.constants';
import { ModerationResolver } from './moderation.resolver';
import { PHOTO_SCREENING_PROVIDER } from './providers/photo-screening.provider';
import { RekognitionProvider } from './providers/rekognition.provider';
import { StubProvider } from './providers/stub.provider';
import { ModerationBanListChecker } from './services/ban-list-checker';
import { FlagQueueService } from './services/flag-queue.service';
import { ModerationActionsService } from './services/moderation-actions.service';
import { PhotoScreeningService } from './services/photo-screening.service';
import { QueueClaimsService } from './services/queue-claims.service';
import { ReportQueueService } from './services/report-queue.service';

/**
 * Photo screening, the report and photo queues, sanctions and the ban list
 * (moderation.md). Auth binds `BAN_LIST_CHECKER` to `ModerationBanListChecker`
 * with `useClass`, so nothing imports this module back.
 */
@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUE_NAMES.moderation }),
    AdminModule,
    ChatsModule,
    MatchesModule,
    PhotosModule,
    SafetyModule,
    S3Module,
  ],
  providers: [
    StubProvider,
    RekognitionProvider,
    {
      // MOD-29: `stub` by default outside production, `rekognition` in production.
      provide: PHOTO_SCREENING_PROVIDER,
      inject: [ConfigService, StubProvider, RekognitionProvider],
      useFactory: (config: ConfigService, stub: StubProvider, rekognition: RekognitionProvider) => {
        const fallback = config.get<boolean>('env.isProduction')
          ? PhotoScreeningProviderName.REKOGNITION
          : PhotoScreeningProviderName.STUB;
        const name = config.get<string>('PHOTO_SCREENING_PROVIDER') || fallback;
        return name === PhotoScreeningProviderName.REKOGNITION ? rekognition : stub;
      },
    },
    ModerationBanListChecker,
    QueueClaimsService,
    PhotoScreeningService,
    ReportQueueService,
    FlagQueueService,
    ModerationActionsService,
    ModerationResolver,
    ModerationProcessor,
  ],
  exports: [ModerationActionsService, PhotoScreeningService],
})
export class ModerationModule {}
