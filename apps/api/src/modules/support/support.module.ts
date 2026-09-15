import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { OptionalMemberAuthGuard } from './optional-member-auth.guard';
import { SupportResolver } from './support.resolver';
import { SupportService } from './support.service';

@Module({
  imports: [AdminModule],
  providers: [SupportService, SupportResolver, OptionalMemberAuthGuard],
})
export class SupportModule {}
