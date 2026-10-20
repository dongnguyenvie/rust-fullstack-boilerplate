import { registerEnumType } from '@nestjs/graphql';

/**
 * Everything `AdminAuditEvent` is allowed to say happened, and to what.
 *
 * Enums rather than free strings, so the vocabulary lives in one place instead
 * of drifting across call sites. The values are persisted: an audit log is a
 * historical record, and renaming an action would make the rows written before
 * the rename unfindable by the name used after it. Add members, never change a
 * value. Use `snake_case` inside a segment.
 */
export enum AdminAuditEntity {
  USER = 'User',
  ROLE = 'Role',
  REPORT = 'Report',
  USER_FLAG = 'UserFlag',
  PHOTO = 'Photo',
  VERIFICATION = 'Verification',
  BAN_ENTRY = 'BanEntry',
  APPEAL = 'Appeal',
  APP_CONFIG = 'AppConfig',
  LEGAL_DOCUMENT = 'LegalDocument',
  SUPPORT_REQUEST = 'SupportRequest',
  ADMIN_ACCOUNT = 'AdminAccount',
  CAMPAIGN = 'Campaign',
  PROMO_CODE = 'PromoCode',
}

export type AuditEntity = AdminAuditEntity;

registerEnumType(AdminAuditEntity, {
  name: 'AdminAuditEntity',
  description: 'Entity type recorded by the admin audit log',
});

export enum AdminAuditAction {
  ADMIN_SIGN_IN = 'admin.sign_in',
  ADMIN_SIGN_IN_FAILED = 'admin.sign_in_failed',
  ADMIN_LOCKED = 'admin.locked',
  ADMIN_SIGN_OUT = 'admin.sign_out',
  ADMIN_TOTP_ENROLLED = 'admin.totp_enrolled',
  ADMIN_TOTP_RESET = 'admin.totp_reset',
  ADMIN_PASSWORD_CHANGE = 'admin.password_change',
  ADMIN_CREATE = 'admin.create',
  ADMIN_ROLE_SET = 'admin.role_set',
  ADMIN_DISABLE = 'admin.disable',
  ADMIN_ENABLE = 'admin.enable',
  /** ADM-6: an admin called something their role does not allow. */
  PERMISSION_DENIED = 'permission_denied',

  PROMO_CODE_CREATE = 'promo_code.create',
  PROMO_CODE_SET_ACTIVE = 'promo_code.set_active',

  USER_HIDE = 'user.hide',
  USER_BAN = 'user.ban',
  USER_RESTORE = 'user.restore',
  USER_WARN = 'user.warn',
  USER_CLEAR_CONTENT = 'user.clear_content',
  USER_SUSPEND = 'user.suspend',
  USER_PRIVILEGES_SET = 'user.privileges.set',
  USER_ROLES_SET = 'user.roles.set',

  ROLE_CREATE = 'role.create',
  ROLE_UPDATE = 'role.update',
  ROLE_DELETE = 'role.delete',

  REPORT_RESOLVE = 'report.resolve',
  FLAG_DISMISS = 'flag.dismiss',
  PHOTO_APPROVE = 'photo.approve',
  PHOTO_REJECT = 'photo.reject',
  VERIFICATION_APPROVE = 'verification.approve',
  VERIFICATION_REJECT = 'verification.reject',
  EVIDENCE_VIEW = 'evidence.view',
  BAN_LIST_ADD = 'ban_list.add',
  BAN_LIST_REMOVE = 'ban_list.remove',
  APPEAL_UPHOLD = 'appeal.uphold',
  APPEAL_OVERTURN = 'appeal.overturn',

  APP_CONFIG_UPDATE = 'app_config.update',
  LEGAL_DOCUMENT_PUBLISH = 'legal_document.publish',
  SUPPORT_REQUEST_CLOSE = 'support_request.close',

  CAMPAIGN_CREATE = 'campaign.create',
  CAMPAIGN_UPDATE = 'campaign.update',
  CAMPAIGN_TEST_SEND = 'campaign.test_send',
  CAMPAIGN_SCHEDULE = 'campaign.schedule',
  CAMPAIGN_CANCEL = 'campaign.cancel',
}

export type AuditAction = AdminAuditAction;

registerEnumType(AdminAuditAction, {
  name: 'AdminAuditAction',
  description: 'Action recorded by the admin audit log',
});
