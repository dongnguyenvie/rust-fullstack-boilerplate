// Package model holds the entities and errors of the appconfig module.
package model

import (
	"encoding/json"
	"net/http"
	"regexp"
	"time"

	"api/common/apperror"
	"api/internal/enum"
)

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

// AppConfig is the single settings row (table app_configs).
type AppConfig struct {
	ID                   string `gorm:"primaryKey"`
	MinVersionIos        *string
	MinVersionAndroid    *string
	LatestVersionIos     *string
	LatestVersionAndroid *string
	StoreURLIos          *string `gorm:"column:store_url_ios"`
	StoreURLAndroid      *string `gorm:"column:store_url_android"`
	MaintenanceEnabled   bool
	MaintenanceMessageEn *string
	MaintenanceMessageVi *string
	MaintenanceEndsAt    *time.Time
	UpdatedByID          *string `gorm:"column:updated_by_id"`
	UpdatedAt            time.Time
	CreatedAt            time.Time
}

// TableName is the table of the entity.
func (AppConfig) TableName() string { return "app_configs" }

// Snapshot is the cached, JSON-friendly view of the settings.
type Snapshot struct {
	MinVersionIos        *string    `json:"minVersionIos"`
	MinVersionAndroid    *string    `json:"minVersionAndroid"`
	LatestVersionIos     *string    `json:"latestVersionIos"`
	LatestVersionAndroid *string    `json:"latestVersionAndroid"`
	StoreURLIos          *string    `json:"storeUrlIos"`
	StoreURLAndroid      *string    `json:"storeUrlAndroid"`
	MaintenanceEnabled   bool       `json:"maintenanceEnabled"`
	MaintenanceMessageEn *string    `json:"maintenanceMessageEn"`
	MaintenanceMessageVi *string    `json:"maintenanceMessageVi"`
	MaintenanceEndsAt    *time.Time `json:"maintenanceEndsAt"`
	UpdatedAt            time.Time  `json:"updatedAt"`
}

// Snapshot returns the view of the row.
func (c AppConfig) Snapshot() Snapshot {
	return Snapshot{
		MinVersionIos: c.MinVersionIos, MinVersionAndroid: c.MinVersionAndroid,
		LatestVersionIos: c.LatestVersionIos, LatestVersionAndroid: c.LatestVersionAndroid,
		StoreURLIos: c.StoreURLIos, StoreURLAndroid: c.StoreURLAndroid,
		MaintenanceEnabled: c.MaintenanceEnabled, MaintenanceMessageEn: c.MaintenanceMessageEn,
		MaintenanceMessageVi: c.MaintenanceMessageVi, MaintenanceEndsAt: c.MaintenanceEndsAt, UpdatedAt: c.UpdatedAt,
	}
}

// LegalDocument is one published version of a document in one locale (table legal_documents).
type LegalDocument struct {
	ID            string `gorm:"primaryKey"`
	Type          enum.LegalDocumentType
	Locale        enum.Locale
	Version       string
	Content       string
	PublishedByID *string `gorm:"column:published_by_id"`
	PublishedAt   time.Time
	CreatedAt     time.Time
}

// TableName is the table of the entity.
func (LegalDocument) TableName() string { return "legal_documents" }

// Patch is a field of a partial update: absent leaves the value, null clears it.
type Patch[T any] struct {
	Set   bool
	Value *T
}

// UnmarshalJSON records that the field was present.
func (p *Patch[T]) UnmarshalJSON(b []byte) error {
	p.Set = true
	if string(b) == "null" {
		p.Value = nil
		return nil
	}
	var v T
	if err := json.Unmarshal(b, &v); err != nil {
		return err
	}
	p.Value = &v
	return nil
}

// SemverPattern is `major.minor.patch`.
var SemverPattern = regexp.MustCompile(`^\d+\.\d+\.\d+$`)

// Errors of the module.
var (
	ErrInvalidVersion = apperror.New(http.StatusBadRequest, apperror.CodeInvalidVersion, "")
	ErrVersionExists  = apperror.New(http.StatusBadRequest, apperror.CodeVersionExists, "")
	ErrMaintenance    = apperror.New(http.StatusServiceUnavailable, apperror.CodeMaintenance, "")
	ErrUpgradeNeeded  = apperror.New(426, apperror.CodeUpgradeRequired, "")
)
