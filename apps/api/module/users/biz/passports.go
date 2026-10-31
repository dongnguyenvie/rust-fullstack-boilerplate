package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/port"
)

var _ port.Passports = (*Passports)(nil)

// Passports implements port.Passports for profiles, discovery and subscriptions (DIS-113..115).
type Passports struct {
	store PassportStore
	d     Deps
}

// NewPassports returns the use case.
func NewPassports(store PassportStore, d Deps) *Passports { return &Passports{store: store, d: d} }

// AppliedPassports implements port.Passports (DIS-113, DIS-114).
func (u *Passports) AppliedPassports(ctx context.Context, userIDs []string) (map[string]port.Place, error) {
	out := map[string]port.Place{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.PassportsOf(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		can, err := u.d.Entitlements.Has(ctx, r.UserID, enum.PaidFeaturePassport)
		if err != nil {
			return nil, err
		}
		if p, ok := u.d.Geocoding.Get(r.PlaceID); can && ok {
			out[r.UserID] = p
		}
	}
	return out, nil
}

// CountryName implements port.Passports.
func (u *Passports) CountryName(code, locale string) string { return countryName(code, locale) }

// ClearPassport implements port.Passports: a plan back to Free sends the member home (DIS-115).
func (u *Passports) ClearPassport(ctx context.Context, userID string) error {
	return u.store.DeletePassport(ctx, userID)
}
