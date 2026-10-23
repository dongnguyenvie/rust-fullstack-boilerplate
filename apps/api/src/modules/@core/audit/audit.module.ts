import { Global, Module } from '@nestjs/common';
import { AdminAuditService } from './admin-audit.service';

/** The staff audit log (ADM-6): global so a staff mutation in any module records its event. */
@Global()
@Module({
  providers: [AdminAuditService],
  exports: [AdminAuditService],
})
export class AuditModule {}
