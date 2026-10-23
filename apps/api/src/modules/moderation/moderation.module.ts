import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Module } from '@core/s3/s3.module';
import { ModerationProcessor } from './jobs/moderation.processor';
import { MODERATION_QUEUE } from './jobs/moderation.jobs';
import { FilesModule } from '@modules/files';
import { ChatsModule } from '@modules/chats';
import { MatchesModule } from '@modules/matches';
import { PhotosModule } from '@modules/photos';
import { SafetyModule } from '@modules/safety';
import { ScreeningProviderName } from './moderation.constants';
import { ModerationResolver } from './moderation.resolver';
import { ModerationNoticesResolver } from './moderation-notices.resolver';
import { AppealResolver } from './moderation-appeals.resolver';
import { AdminAppealResolver } from './moderation-admin-appeals.resolver';
import { PHOTO_SCREENING_PROVIDER } from './providers/photo-screening.provider';
import { RekognitionProvider } from './providers/rekognition.provider';
import { StubProvider } from './providers/stub.provider';
import { RekognitionVideoProvider } from './providers/rekognition-video.provider';
import { StubVideoProvider } from './providers/stub-video.provider';
import { VIDEO_SCREENING_PROVIDER } from './providers/video-screening.provider';
import { FACE_VERIFICATION_PROVIDER } from './providers/face-verification.provider';
import { RekognitionFaceVerificationProvider } from './providers/rekognition-face-verification.provider';
import { StubFaceVerificationProvider } from './providers/stub-face-verification.provider';
import { VerificationResolver } from './moderation-verification.resolver';
import { AdminVerificationResolver } from './moderation-admin-verification.resolver';
import { VerificationService } from './services/verification.service';
import { AppealsService } from './services/appeals.service';
import { ModerationBanListChecker } from './services/ban-list.checker';
import { FlagQueueService } from './services/flag-queue.service';
import { ModerationActionsService } from './services/moderation-actions.service';
import { PhotoScreeningService } from './services/photo-screening.service';
import { QueueClaimsService } from './services/queue-claims.service';
import { ReportQueueService } from './services/report-queue.service';
import { ModerationCron } from './jobs/moderation.cron';
import { ModerationAppealOffers } from './providers/appeal-offers.provider';
import { BAN_LIST_CHECKER, SANCTION_APPEALS } from '@modules/auth';
import { registerQueue } from '@queue/core';

/**
 * Photo screening, the report and photo queues, sanctions and the ban list
 * (moderation.md). It binds auth's ports `BAN_LIST_CHECKER` (ACC-70..73) and
 * `SANCTION_APPEALS` (MOD-81) and is global so auth gets them without importing
 * this module (ENG-473).
 */
@Global()
@Module({
  imports: [
    registerQueue(MODERATION_QUEUE),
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
    { provide: BAN_LIST_CHECKER, useExisting: ModerationBanListChecker },
    { provide: SANCTION_APPEALS, useClass: ModerationAppealOffers },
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
  exports: [ModerationActionsService, PhotoScreeningService, BAN_LIST_CHECKER, SANCTION_APPEALS],
})
export class ModerationModule {}
