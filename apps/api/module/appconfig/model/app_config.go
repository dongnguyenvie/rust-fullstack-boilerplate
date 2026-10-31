package model

import "time"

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
