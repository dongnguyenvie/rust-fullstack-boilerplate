import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@queue/core';
import { AdminModule } from '@modules/admin/admin.module';
import { FilesModule } from '@modules/files/files.module';
import { SupportProcessor } from '@queue/support/support.processor';
import { SupportMailService } from './support-mail.service';
import { SupportResolver } from './support.resolver';
import { AdminSupportResolver } from './support-admin.resolver';
import { SupportService } from './support.service';

@Module({
  imports: [AdminModule, FilesModule, BullModule.registerQueue({ name: QUEUE_NAMES.support })],
  providers: [SupportService, SupportMailService, SupportProcessor, SupportResolver, AdminSupportResolver],
})
export class SupportModule {}
