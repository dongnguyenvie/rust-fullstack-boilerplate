package app

import (
	"context"

	usersport "api/module/users/port"
)

// No-op adapters for providers that are not merged yet. Each has a TODO naming the phase that
// replaces it; a module phase that wires a cross-module interface to a no-op adds one here. Every
// provider is merged now, so only the late binding of a module built after its consumer remains.

// latePassports hands the users module's passports to subscriptions, which is built first because
// users needs its entitlements (DIS-115).
type latePassports struct{ p usersport.Passports }

func (l *latePassports) ClearPassport(ctx context.Context, userID string) error {
	if l.p == nil {
		return nil
	}
	return l.p.ClearPassport(ctx, userID)
}
