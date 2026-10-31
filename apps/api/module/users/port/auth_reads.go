package port

import (
	"context"
	"errors"
	"time"
)

// ErrConflict is returned by AuthReads.Create when the email or phone is taken (a unique
// violation: two first sign-ins raced).
var ErrConflict = errors.New("users: unique violation")

// AuthMember is the users row as sign-in reads and creates it.
type AuthMember struct {
	ID                    string
	Email                 string
	Phone                 *string
	Name                  *string
	Status                string
	SuspendedUntil        *time.Time
	DeletedAt             *time.Time
	PurgeAfter            *time.Time
	PurgedAt              *time.Time
	OnboardingCompletedAt *time.Time
	CreatedAt             time.Time
	UpdatedAt             time.Time
}

// AuthReads is what the auth module reads and writes of the users table (ENG-567): the member of a
// session, the first row of a new account, the name of a provider, the last-active stamp. Calls
// join the transaction ctx carries (ENG-489).
type AuthReads interface {
	// Find returns the member, or nil.
	Find(ctx context.Context, id string) (*AuthMember, error)
	// Create inserts the member with status and name as given; a taken email or phone returns
	// ErrConflict.
	Create(ctx context.Context, m AuthMember) error
	// SetName sets the display name.
	SetName(ctx context.Context, id, name string) error
	// TouchLastActive stamps last_active_at unless it was stamped within the throttle already
	// (DIS-80, ENG-575), so replicas without a shared cache still write at most once per window.
	TouchLastActive(ctx context.Context, id string, now time.Time, throttle time.Duration) error
}
