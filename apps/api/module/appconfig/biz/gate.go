package biz

import (
	"context"

	"api/internal/enum"
	"api/module/appconfig/model"
)

// Gate is the global check of APP-25 / APP-26: MAINTENANCE while maintenance is on, UPGRADE_REQUIRED
// when the client names a platform and version below the minimum. It fails open: an unreadable
// config never locks anyone out.
type Gate struct {
	read reader
	d    Deps
}

// NewGate returns the use case.
func NewGate(store ReaderStore, d Deps) *Gate {
	return &Gate{read: newReader(store, d), d: d}
}

// Run returns the error that stops the request, or nil.
func (u *Gate) Run(ctx context.Context, platform enum.DevicePlatform, version string) error {
	c, err := u.read.settings(ctx)
	if err != nil {
		return nil
	}
	if IsMaintenanceActive(c, u.d.Clock.Now()) {
		return model.ErrMaintenance
	}
	if platform != "" && version != "" && IsBelowMinimum(c, platform, version) {
		return model.ErrUpgradeNeeded
	}
	return nil
}
