import { Module } from '@nestjs/common';
import { SUPPORT_QUEUE } from './jobs/support.jobs';
import { FilesModule } from '@modules/files/files.module';
import { SupportProcessor } from './jobs/support.processor';
import { SupportMailService } from './support-mail.service';
import { SupportResolver } from './support.resolver';
import { AdminSupportResolver } from './support-admin.resolver';
import { SupportService } from './support.service';
import { registerQueue } from '@queue/core';

@Module({
  imports: [FilesModule, registerQueue(SUPPORT_QUEUE)],
  providers: [SupportService, SupportMailService, SupportProcessor, SupportResolver, AdminSupportResolver],
})
export class SupportModule {}
