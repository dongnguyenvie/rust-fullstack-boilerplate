/**
 * The audit vocabulary lives in `@core/audit`; Prisma's `@FieldType` on `AdminAuditEvent`
 * (`prisma/schema/admin.prisma`) imports it from there. Re-exported for the admin module.
 */
export { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
