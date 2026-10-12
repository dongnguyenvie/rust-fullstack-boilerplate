import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Module } from '@core/s3/s3.module';
import { ModerationProcessor } from '@modules/@queue/moderation/moderation.processor';
import { QUEUE_NAMES } from '@modules/@queue/core';
import { AdminModule } from '../admin/admin.module';
import { FilesModule } from '../files/files.module';
import { ChatsModule } from '../chats/chats.module';
import { MatchesModule } from '../matches/matches.module';
import { PhotosModule } from '../photos/photos.module';
import { SafetyModule } from '../safety/safety.module';
import { ScreeningProviderName } from './moderation.constants';
import { ModerationResolver } from './moderation.resolver';
import { ModerationNoticesResolver } from './moderation-notices.resolver';
import { AppealResolver } from './appeal.resolver';
import { AdminAppealResolver } from './admin-appeal.resolver';
import { PHOTO_SCREENING_PROVIDER } from './providers/photo-screening.provider';
import { RekognitionProvider } from './providers/rekognition.provider';
import { StubProvider } from './providers/stub.provider';
import { RekognitionVideoProvider } from './providers/rekognition-video.provider';
import { StubVideoProvider } from './providers/stub-video.provider';
import { VIDEO_SCREENING_PROVIDER } from './providers/video-screening.provider';
import { FACE_VERIFICATION_PROVIDER } from './providers/face-verification.provider';
import { RekognitionFaceVerificationProvider } from './providers/rekognition-face-verification.provider';
import { StubFaceVerificationProvider } from './providers/stub-face-verification.provider';
import { VerificationResolver } from './verification.resolver';
import { AdminVerificationResolver } from './admin-verification.resolver';
import { VerificationService } from './services/verification.service';
import { AppealsService } from './services/appeals.service';
import { ModerationBanListChecker } from './services/ban-list-checker';
import { FlagQueueService } from './services/flag-queue.service';
import { ModerationActionsService } from './services/moderation-actions.service';
import { PhotoScreeningService } from './services/photo-screening.service';
import { QueueClaimsService } from './services/queue-claims.service';
import { ReportQueueService } from './services/report-queue.service';
import { ModerationCron } from './moderation.cron';

/**
 * Photo screening, the report and photo queues, sanctions and the ban list
 * (moderation.md). Auth binds `BAN_LIST_CHECKER` to `ModerationBanListChecker`
 * with `useClass`, so nothing imports this module back.
 */
@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUE_NAMES.moderation }),
    AdminModule,
    FilesModule,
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
        const name = config.get<string>('moderation.photoScreening.provider');
        return name === ScreeningProviderName.REKOGNITION ? rekognition : stub;
      },
    },
    StubVideoProvider,
    RekognitionVideoProvider,
    {
      // MOD-72: `stub` by default outside production, `rekognition` in production.
      provide: VIDEO_SCREENING_PROVIDER,
      inject: [ConfigService, StubVideoProvider, RekognitionVideoProvider],
      useFactory: (config: ConfigService, stub: StubVideoProvider, rekognition: RekognitionVideoProvider) => {
        const name = config.get<string>('moderation.videoScreening.provider');
        return name === ScreeningProviderName.REKOGNITION ? rekognition : stub;
      },
    },
    StubFaceVerificationProvider,
    RekognitionFaceVerificationProvider,
    {
      // MOD-68: `stub` by default outside production, `rekognition` in production.
      provide: FACE_VERIFICATION_PROVIDER,
      inject: [ConfigService, StubFaceVerificationProvider, RekognitionFaceVerificationProvider],
      useFactory: (
        config: ConfigService,
        stub: StubFaceVerificationProvider,
        rekognition: RekognitionFaceVerificationProvider,
      ) => {
        const name = config.get<string>('moderation.faceVerification.provider');
        return name === ScreeningProviderName.REKOGNITION ? rekognition : stub;
      },
    },
    ModerationBanListChecker,
    QueueClaimsService,
    VerificationService,
    ModerationCron,
    VerificationResolver,
    AdminVerificationResolver,
    PhotoScreeningService,
    ReportQueueService,
    FlagQueueService,
    ModerationActionsService,
    ModerationResolver,
    ModerationNoticesResolver,
    AppealsService,
    AppealResolver,
    AdminAppealResolver,
    ModerationProcessor,
  ],
  exports: [ModerationActionsService, PhotoScreeningService],
})
export class ModerationModule {}
