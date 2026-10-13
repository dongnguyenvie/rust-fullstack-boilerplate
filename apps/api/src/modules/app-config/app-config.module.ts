import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AdminModule } from '@modules/admin/admin.module';
import { AppConfigResolver } from './app-config.resolver';
import { AppConfigService } from './app-config.service';
import { AppStatusGuard } from './app-status.guard';
import { LegalDocumentsService } from './legal-documents.service';

@Module({
  imports: [AdminModule],
  providers: [
    AppConfigService,
    LegalDocumentsService,
    AppConfigResolver,
    { provide: APP_GUARD, useClass: AppStatusGuard },
  ],
  exports: [AppConfigService, LegalDocumentsService],
})
export class AppConfigModule {}
