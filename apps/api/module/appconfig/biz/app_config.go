package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/appconfig/model"
)

type configStore interface {
	// GetOrCreateConfig reads the settings row, creating it with defaults on first read.
	GetOrCreateConfig(ctx context.Context) (model.AppConfig, error)
	// SaveConfig applies the column changes and returns the row.
	SaveConfig(ctx context.Context, changes map[string]any) (model.AppConfig, error)
}

// Get returns the cached settings.
func (s *Service) Get(ctx context.Context) (model.Snapshot, error) {
	if snap, ok, err := s.snapshot.Get(ctx, cacheKey); err == nil && ok {
		return snap, nil
	}
	row, err := s.store.GetOrCreateConfig(ctx)
	if err != nil {
		return model.Snapshot{}, err
	}
	snap := row.Snapshot()
	_ = s.snapshot.Set(ctx, cacheKey, snap, cacheTTL)
	return snap, nil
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

// Maintenance is the maintenance state shown to clients.
type Maintenance struct {
	Enabled   bool
	MessageEn *string
	MessageVi *string
	EndsAt    *time.Time
}

// Status is what a client learns at cold start (APP-21).
type Status struct {
	ForceUpdate bool
	SoftUpdate  bool
	Maintenance Maintenance
	StoreURL    *string
}

func maintenanceOf(c model.Snapshot, enabled bool) Maintenance {
	return Maintenance{Enabled: enabled, MessageEn: c.MaintenanceMessageEn, MessageVi: c.MaintenanceMessageVi, EndsAt: c.MaintenanceEndsAt}
}

// AppStatus answers the public status for a platform and build version.
func (s *Service) AppStatus(ctx context.Context, platform enum.DevicePlatform, version string) (Status, error) {
	c, err := s.Get(ctx)
	if err != nil {
		return Status{}, err
	}
	force := IsBelowMinimum(c, platform, version)
	st := Status{ForceUpdate: force, Maintenance: maintenanceOf(c, IsMaintenanceActive(c, s.clock.Now()))}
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

// Gate is the global check of APP-25 / APP-26: MAINTENANCE while maintenance is on, UPGRADE_REQUIRED
// when the client names a platform and version below the minimum. It fails open: an unreadable
// config never locks anyone out.
func (s *Service) Gate(ctx context.Context, platform enum.DevicePlatform, version string) error {
	c, err := s.Get(ctx)
	if err != nil {
		return nil
	}
	if IsMaintenanceActive(c, s.clock.Now()) {
		return model.ErrMaintenance
	}
	if platform != "" && version != "" && IsBelowMinimum(c, platform, version) {
		return model.ErrUpgradeNeeded
	}
	return nil
}

// Current is the settings for the admin console.
func (s *Service) Current(ctx context.Context) (model.Snapshot, error) { return s.Get(ctx) }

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

// Update changes the settings (APP-21..28) and audits it.
func (s *Service) Update(ctx context.Context, actorID string, in UpdateInput, meta Meta) (model.Snapshot, error) {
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
			return model.Snapshot{}, model.ErrInvalidVersion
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
	changes["updated_by_id"] = actorID

	before, err := s.Get(ctx)
	if err != nil {
		return model.Snapshot{}, err
	}
	row, err := s.store.SaveConfig(ctx, changes)
	if err != nil {
		return model.Snapshot{}, err
	}
	_ = s.snapshot.Delete(ctx, cacheKey)
	after := row.Snapshot()
	s.record(ctx, actorID, model.AuditActionConfigUpdate, model.AuditEntityAppConfig, model.RowID, before, after, meta)
	return after, nil
}

// Maintenance returns the maintenance view of a snapshot as the admin sees it (enabled flag as set).
func (Service) Maintenance(c model.Snapshot) Maintenance {
	return maintenanceOf(c, c.MaintenanceEnabled)
}

// MaintenanceActive is the maintenance view as clients see it (enabled and not ended).
func (s *Service) MaintenanceActive(c model.Snapshot) Maintenance {
	return maintenanceOf(c, IsMaintenanceActive(c, s.clock.Now()))
}
