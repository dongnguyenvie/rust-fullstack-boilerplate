import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppConfigResolver } from './app-config.resolver';
import { AppConfigService } from './app-config.service';
import { AppStatusGuard } from './app-status.guard';
import { LegalDocumentsService } from './legal-documents.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 10;

@Module({
  providers: [
    AppConfigService,
    LegalDocumentsService,
    AppConfigResolver,
    { provide: APP_GUARD, useClass: AppStatusGuard },
  ],
  exports: [AppConfigService, LegalDocumentsService],
})
export class AppConfigModule {}
