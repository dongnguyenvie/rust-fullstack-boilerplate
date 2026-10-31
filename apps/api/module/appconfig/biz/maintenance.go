package biz

import (
	"time"

	"api/internal/enum"
	"api/module/appconfig/model"
)

// Maintenance is the maintenance state shown to clients and to the admin console.
type Maintenance struct {
	Enabled   bool
	MessageEn *string
	MessageVi *string
	EndsAt    *time.Time
}

// MaintenanceView is the maintenance state of a snapshot with the given enabled flag: the admin
// sees the flag as set, a client sees IsMaintenanceActive.
func MaintenanceView(c model.Snapshot, enabled bool) Maintenance {
	return Maintenance{Enabled: enabled, MessageEn: c.MaintenanceMessageEn, MessageVi: c.MaintenanceMessageVi, EndsAt: c.MaintenanceEndsAt}
}

// IsMaintenanceActive is true while maintenance is on and has not passed its end.
func IsMaintenanceActive(c model.Snapshot, now time.Time) bool {
	if !c.MaintenanceEnabled {
		return false
	}
	return c.MaintenanceEndsAt == nil || c.MaintenanceEndsAt.After(now)
}

// IsBelowMinimum is true when the build is below the minimum of its platform.
func IsBelowMinimum(c model.Snapshot, platform enum.DevicePlatform, version string) bool {
	switch platform {
	case enum.DevicePlatformIos:
		return model.IsBelow(version, c.MinVersionIos)
	case enum.DevicePlatformAndroid:
		return model.IsBelow(version, c.MinVersionAndroid)
	}
	return false
}
