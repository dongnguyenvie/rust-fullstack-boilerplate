package biz

import (
	"context"

	"api/internal/enum"
	"api/module/appconfig/model"
)

// Status is what a client learns at cold start (APP-21).
type Status struct {
	ForceUpdate bool
	SoftUpdate  bool
	Maintenance Maintenance
	StoreURL    *string
}

// AppStatus answers the public status for a platform and build version.
type AppStatus struct {
	read reader
	d    Deps
}

// NewAppStatus returns the use case.
func NewAppStatus(store ReaderStore, d Deps) *AppStatus {
	return &AppStatus{read: newReader(store, d), d: d}
}

// Run answers the status.
func (u *AppStatus) Run(ctx context.Context, platform enum.DevicePlatform, version string) (Status, error) {
	c, err := u.read.settings(ctx)
	if err != nil {
		return Status{}, err
	}
	force := IsBelowMinimum(c, platform, version)
	st := Status{ForceUpdate: force, Maintenance: MaintenanceView(c, IsMaintenanceActive(c, u.d.Clock.Now()))}
	switch platform {
	case enum.DevicePlatformIos:
		st.SoftUpdate = !force && model.IsBelow(version, c.LatestVersionIos)
		st.StoreURL = c.StoreURLIos
	case enum.DevicePlatformAndroid:
		st.SoftUpdate = !force && model.IsBelow(version, c.LatestVersionAndroid)
		st.StoreURL = c.StoreURLAndroid
	}
	return st, nil
}
