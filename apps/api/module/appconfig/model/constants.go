package model

import "api/internal/enum"

// RowID is the id of the single app_configs row.
const RowID = "default"

// UnpublishedLegalVersion is reported (and accepted) while no Terms / Privacy is published.
const UnpublishedLegalVersion = "1"

// DefaultLegalLocale is the fallback of a legal document without the asked locale.
const DefaultLegalLocale = enum.LocaleEn

// Audit vocabulary of this module (the values of the admin audit log).
const (
	AuditEntityAppConfig     = "AppConfig"
	AuditEntityLegalDocument = "LegalDocument"
	AuditActionConfigUpdate  = "app_config.update"
	AuditActionLegalPublish  = "legal_document.publish"
)
