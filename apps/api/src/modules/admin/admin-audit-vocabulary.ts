/**
 * The audit vocabulary lives in `@core/audit`. Prisma's `@FieldType` on `AdminAuditEvent`
 * (`prisma/schema/admin.prisma`) imports the enums from this path for the generated DTO.
 */
export { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
