import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@queue/core';
import { AdminModule } from '../admin/admin.module';
import { FilesModule } from '../files/files.module';
import { SupportProcessor } from '@modules/@queue/support/support.processor';
import { SupportMailService } from './support-mail.service';
import { SupportResolver } from './support.resolver';
import { AdminSupportResolver } from './admin-support.resolver';
import { SupportService } from './support.service';

@Module({
  imports: [AdminModule, FilesModule, BullModule.registerQueue({ name: QUEUE_NAMES.support })],
  providers: [SupportService, SupportMailService, SupportProcessor, SupportResolver, AdminSupportResolver],
})
export class SupportModule {}
