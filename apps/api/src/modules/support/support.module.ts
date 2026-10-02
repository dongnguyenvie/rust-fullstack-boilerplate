import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@queue/core';
import { AdminModule } from '../admin/admin.module';
import { FilesModule } from '../files/files.module';
import { OptionalMemberAuthGuard } from './optional-member-auth.guard';
import { SupportMailProcessor } from './support-mail.processor';
import { SupportMailService } from './support-mail.service';
import { SupportResolver } from './support.resolver';
import { SupportService } from './support.service';

@Module({
  imports: [AdminModule, FilesModule, BullModule.registerQueue({ name: QUEUE_NAMES.support })],
  providers: [SupportService, SupportMailService, SupportMailProcessor, SupportResolver, OptionalMemberAuthGuard],
})
export class SupportModule {}
