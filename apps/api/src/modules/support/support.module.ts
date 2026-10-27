import { Module } from '@nestjs/common';
import { FilesModule } from '@modules/files';
import { SupportMailService } from './support-mail.service';
import { SupportResolver } from './support.resolver';
import { AdminSupportResolver } from './support-admin.resolver';
import { SupportService } from './support.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 20;

@Module({
  imports: [FilesModule],
  providers: [SupportService, SupportMailService, SupportResolver, AdminSupportResolver],
})
export class SupportModule {}
