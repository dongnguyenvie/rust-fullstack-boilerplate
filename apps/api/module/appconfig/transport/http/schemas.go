package http

import (
	"time"

	"api/internal/enum"
	"api/module/appconfig/biz"
	"api/module/appconfig/model"
)

// Maintenance is the maintenance state.
type Maintenance struct {
	Enabled   bool       `json:"enabled"`
	MessageEn *string    `json:"messageEn"`
	MessageVi *string    `json:"messageVi"`
	EndsAt    *time.Time `json:"endsAt"`
}

func toMaintenance(m biz.Maintenance) Maintenance {
	return Maintenance{Enabled: m.Enabled, MessageEn: m.MessageEn, MessageVi: m.MessageVi, EndsAt: m.EndsAt}
}

// LegalDocument is one published document.
type LegalDocument struct {
	ID          string                 `json:"id"`
	Type        enum.LegalDocumentType `json:"type" enum:"TERMS,PRIVACY,COMMUNITY_GUIDELINES"`
	Locale      enum.Locale            `json:"locale" enum:"en,vi"`
	Version     string                 `json:"version"`
	Content     string                 `json:"content"`
	PublishedAt time.Time              `json:"publishedAt"`
}

func toLegal(d model.LegalDocument) LegalDocument {
	return LegalDocument{ID: d.ID, Type: d.Type, Locale: d.Locale, Version: d.Version, Content: d.Content, PublishedAt: d.PublishedAt}
}

// AppConfig is the settings as the admin console sees them.
type AppConfig struct {
	MinVersionIos        *string     `json:"minVersionIos"`
	MinVersionAndroid    *string     `json:"minVersionAndroid"`
	LatestVersionIos     *string     `json:"latestVersionIos"`
	LatestVersionAndroid *string     `json:"latestVersionAndroid"`
	StoreURLIos          *string     `json:"storeUrlIos"`
	StoreURLAndroid      *string     `json:"storeUrlAndroid"`
	Maintenance          Maintenance `json:"maintenance"`
	UpdatedAt            time.Time   `json:"updatedAt"`
}

func toConfig(c model.Snapshot) AppConfig {
	return AppConfig{
		MinVersionIos: c.MinVersionIos, MinVersionAndroid: c.MinVersionAndroid,
		LatestVersionIos: c.LatestVersionIos, LatestVersionAndroid: c.LatestVersionAndroid,
		StoreURLIos: c.StoreURLIos, StoreURLAndroid: c.StoreURLAndroid,
		Maintenance: toMaintenance(biz.MaintenanceView(c, c.MaintenanceEnabled)), UpdatedAt: c.UpdatedAt,
	}
}
