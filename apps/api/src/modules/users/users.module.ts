import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { FilesModule } from '@modules/files';
import { PhotosModule } from '@modules/photos';
import { PassportModule } from './passport/passport.module';
import { AccountPurgeService } from './services/account-purge.service';
import { AccountDeletionService } from './services/account-deletion.service';
import { DataExportService } from './services/data-export.service';
import { IdentitiesService } from './services/identities.service';
import { UnderageBlockService } from './services/underage-block.service';
import { LastActiveInterceptor } from './last-active.interceptor';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';
import { UsersAnalyticsListener } from './users-analytics.listener';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 30;

/**
 * Member account: onboarding basics, locale, identities and change email,
 * delete / restore and the purge (run by `@jobs`, ENG-476). Sessions, consent and OTP come from the
 * global member auth module. Passport (DIS-110..115) is the `passport/` sub-module.
 */
@Module({
  imports: [PhotosModule, FilesModule, PassportModule],
  providers: [
    UsersAnalyticsListener,
    UsersService,
    IdentitiesService,
    AccountDeletionService,
    UnderageBlockService,
    DataExportService,
    AccountPurgeService,
    UsersResolver,
    { provide: APP_INTERCEPTOR, useClass: LastActiveInterceptor },
  ],
  exports: [UsersService, AccountDeletionService, AccountPurgeService, DataExportService],
})
export class UsersModule {}
