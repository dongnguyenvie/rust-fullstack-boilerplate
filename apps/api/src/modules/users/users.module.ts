import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { QUEUE_NAMES } from '@modules/@queue/core';
import { FilesModule } from '../files/files.module';
import { PhotosModule } from '../photos/photos.module';
import { PassportModule } from './passport/passport.module';
import { DataExportCron } from './jobs/data-export.cron';
import { AccountPurgeCron } from './jobs/account-purge.cron';
import { AccountPurgeJob } from './jobs/account-purge.job';
import { UsersProcessor } from '@modules/@queue/users/users.processor';
import { AccountDeletionService } from './services/account-deletion.service';
import { DataExportService } from './services/data-export.service';
import { IdentitiesService } from './services/identities.service';
import { UnderageBlockService } from './services/underage-block.service';
import { LastActiveInterceptor } from './last-active.interceptor';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';

/**
 * Member account: onboarding basics, locale, identities and change email,
 * delete / restore and the purge job. Sessions, consent and OTP come from the
 * global member auth module. Passport (DIS-110..115) is the `passport/` sub-module.
 */
@Module({
  imports: [BullModule.registerQueue({ name: QUEUE_NAMES.users }), PhotosModule, FilesModule, PassportModule],
  providers: [
    UsersService,
    IdentitiesService,
    AccountDeletionService,
    UnderageBlockService,
    DataExportService,
    DataExportCron,
    AccountPurgeJob,
    AccountPurgeCron,
    UsersProcessor,
    UsersResolver,
    { provide: APP_INTERCEPTOR, useClass: LastActiveInterceptor },
  ],
  exports: [UsersService],
})
export class UsersModule {}
