package biz

import (
	"context"
	"time"

	"api/module/appconfig/model"
)

// UpdateAppConfigStore is what the settings update needs from storage.
type UpdateAppConfigStore interface {
	ReaderStore
	// SaveConfig applies the column changes and returns the row.
	SaveConfig(ctx context.Context, changes map[string]any) (model.AppConfig, error)
}

// UpdateInput is a partial update: only the Set fields change, a null clears.
type UpdateInput struct {
	MinVersionIos        model.Patch[string]
	MinVersionAndroid    model.Patch[string]
	LatestVersionIos     model.Patch[string]
	LatestVersionAndroid model.Patch[string]
	StoreURLIos          model.Patch[string]
	StoreURLAndroid      model.Patch[string]
	MaintenanceEnabled   model.Patch[bool]
	MaintenanceMessageEn model.Patch[string]
	MaintenanceMessageVi model.Patch[string]
	MaintenanceEndsAt    model.Patch[time.Time]
}

// UpdateAppConfig changes the settings (APP-21..28) and audits it.
type UpdateAppConfig struct {
	store UpdateAppConfigStore
	read  reader
	d     Deps
}

// NewUpdateAppConfig returns the use case.
func NewUpdateAppConfig(store UpdateAppConfigStore, d Deps) *UpdateAppConfig {
	return &UpdateAppConfig{store: store, read: newReader(store, d), d: d}
}

// Run applies the update and returns the new settings.
func (u *UpdateAppConfig) Run(ctx context.Context, actorID string, in UpdateInput, meta Meta) (model.Snapshot, error) {
	changes, err := changesOf(in)
	if err != nil {
		return model.Snapshot{}, err
	}
	changes["updated_by_id"] = actorID

	before, err := u.read.settings(ctx)
	if err != nil {
		return model.Snapshot{}, err
	}
	row, err := u.store.SaveConfig(ctx, changes)
	if err != nil {
		return model.Snapshot{}, err
	}
	_ = u.d.Snapshot.Delete(ctx, cacheKey)
	after := row.Snapshot()
	record(ctx, u.d, actorID, model.AuditActionConfigUpdate, model.AuditEntityAppConfig, model.RowID, before, after, meta)
	return after, nil
}

// changesOf maps the set fields to columns; a version must be a semver.
func changesOf(in UpdateInput) (map[string]any, error) {
	changes := map[string]any{}
	for _, f := range []struct {
		col string
		p   model.Patch[string]
	}{
		{"min_version_ios", in.MinVersionIos}, {"min_version_android", in.MinVersionAndroid},
		{"latest_version_ios", in.LatestVersionIos}, {"latest_version_android", in.LatestVersionAndroid},
	} {
		if !f.p.Set {
			continue
		}
		if f.p.Value != nil && !model.SemverPattern.MatchString(*f.p.Value) {
			return nil, model.ErrInvalidVersion
		}
		changes[f.col] = f.p.Value
	}
	for col, p := range map[string]model.Patch[string]{
		"store_url_ios": in.StoreURLIos, "store_url_android": in.StoreURLAndroid,
		"maintenance_message_en": in.MaintenanceMessageEn, "maintenance_message_vi": in.MaintenanceMessageVi,
	} {
		if p.Set {
			changes[col] = p.Value
		}
	}
	if in.MaintenanceEnabled.Set && in.MaintenanceEnabled.Value != nil {
		changes["maintenance_enabled"] = *in.MaintenanceEnabled.Value
	}
	if in.MaintenanceEndsAt.Set {
		changes["maintenance_ends_at"] = in.MaintenanceEndsAt.Value
	}
	return changes, nil
}
