package biz

import (
	"context"

	"api/module/appconfig/model"
)

// CurrentAppConfig is the settings for the admin console.
type CurrentAppConfig struct{ read reader }

// NewCurrentAppConfig returns the use case.
func NewCurrentAppConfig(store ReaderStore, d Deps) *CurrentAppConfig {
	return &CurrentAppConfig{read: newReader(store, d)}
}

// Run returns the settings.
func (u *CurrentAppConfig) Run(ctx context.Context) (model.Snapshot, error) {
	return u.read.settings(ctx)
}
