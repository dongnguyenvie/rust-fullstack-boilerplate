/**
 * Action keys of the audit log, for the filter (mirrors `AdminAuditAction`
 * in apps/api/src/modules/admin/admin-audit-vocabulary.ts). The table shows
 * any key the API returns, listed here or not.
 */
export const AUDIT_ACTIONS = [
  'admin.sign_in',
  'admin.sign_in_failed',
  'admin.locked',
  'admin.sign_out',
  'admin.totp_enrolled',
  'admin.totp_reset',
  'admin.password_change',
  'admin.create',
  'admin.role_set',
  'admin.disable',
  'admin.enable',
  'permission_denied',
  'user.hide',
  'user.warn',
  'user.suspend',
  'user.ban',
  'user.restore',
  'user.clear_content',
  'user.privileges.set',
  'user.roles.set',
  'role.create',
  'role.update',
  'role.delete',
  'report.resolve',
  'photo.approve',
  'photo.reject',
  'evidence.view',
  'ban_list.add',
  'ban_list.remove',
  'app_config.update',
  'legal_document.publish',
  'support_request.close',
] as const;
