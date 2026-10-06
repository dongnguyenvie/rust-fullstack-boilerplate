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
  'flag.dismiss',
  'photo.approve',
  'photo.reject',
  'verification.approve',
  'verification.reject',
  'evidence.view',
  'ban_list.add',
  'ban_list.remove',
  'appeal.uphold',
  'appeal.overturn',
  'app_config.update',
  'legal_document.publish',
  'support_request.close',
  'campaign.create',
  'campaign.update',
  'campaign.schedule',
  'campaign.test_send',
  'promo_code.create',
  'promo_code.set_active',
] as const;

/** The action's label (`admin.audit.actions.<key with _ for .>`); a key the console does not know shows as is. */
export function useAuditActionLabel() {
  const { t, te } = useI18n();
  return (action: string) => {
    const key = `admin.audit.actions.${action.replaceAll('.', '_')}`;
    return te(key) ? t(key) : action;
  };
}
