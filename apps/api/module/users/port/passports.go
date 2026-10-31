package port

import "context"

// Passports is the passport of the dating app, cut from the boilerplate. It stays only until
// subscriptions drops its Passports provider (BP-1.7) and BP-1.13 removes the wiring; nothing
// is stored behind it.
type Passports interface {
	// ClearPassport does nothing.
	ClearPassport(ctx context.Context, userID string) error
}
