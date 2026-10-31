package biz

import "context"

// ClearPassportLocation is DIS-111: back to the real location.
type ClearPassportLocation struct {
	store    PassportStore
	passport *MyPassport
}

// NewClearPassportLocation returns the use case.
func NewClearPassportLocation(store PassportStore, d Deps) *ClearPassportLocation {
	return &ClearPassportLocation{store: store, passport: NewMyPassport(store, d)}
}

// Run clears the passport and returns the status.
func (u *ClearPassportLocation) Run(ctx context.Context, userID string) (PassportStatus, error) {
	if err := u.store.DeletePassport(ctx, userID); err != nil {
		return PassportStatus{}, err
	}
	return u.passport.Run(ctx, userID)
}
