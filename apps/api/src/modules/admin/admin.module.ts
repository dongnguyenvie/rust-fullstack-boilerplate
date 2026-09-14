import { Module } from '@nestjs/common';
import { AdminAuditService } from './admin-audit.service';

/**
 * Admin-console plumbing shared by the staff surfaces: every staff mutation
 * records an audit event through AdminAuditService.
 */
@Module({
  providers: [AdminAuditService],
  exports: [AdminAuditService],
})
export class AdminModule {}
