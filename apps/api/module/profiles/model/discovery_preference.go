package model

import "time"

// DiscoveryPreference is a member's discovery settings (PRO-50..53).
type DiscoveryPreference struct {
	UserID         string    `gorm:"column:user_id;primaryKey"`
	MaxDistanceKm  int       `gorm:"column:max_distance_km"`
	AgeMin         int       `gorm:"column:age_min"`
	AgeMax         int       `gorm:"column:age_max"`
	WidenWhenEmpty bool      `gorm:"column:widen_when_empty"`
	CreatedAt      time.Time `gorm:"column:created_at"`
	UpdatedAt      time.Time `gorm:"column:updated_at"`
}

// TableName is the table of DiscoveryPreference.
func (DiscoveryPreference) TableName() string { return "discovery_preferences" }
