import { Module } from '@nestjs/common';
import { FilesModule } from '@modules/files';
import { SupportMailService } from './support-mail.service';
import { SupportResolver } from './support.resolver';
import { AdminSupportResolver } from './support-admin.resolver';
import { SupportService } from './support.service';

@Module({
  imports: [FilesModule],
  providers: [SupportService, SupportMailService, SupportResolver, AdminSupportResolver],
})
export class SupportModule {}
