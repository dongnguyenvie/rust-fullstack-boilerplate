package users

import (
	"context"

	"api/module/users/port"
)

// noPassports answers the Passports consumers still wired in internal/app (TODO(BP-1.13): remove
// with subscriptions' provider).
type noPassports struct{}

func (noPassports) ClearPassport(context.Context, string) error { return nil }

// Passports is a no-op: the passport is cut (BP-1.8).
func (m *Module) Passports() port.Passports { return noPassports{} }
