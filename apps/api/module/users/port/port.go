// Package port is what other modules may import from users: member lookups (support,
// notifications, admin), the passport cities other modules show (profiles, discovery), and the
// admin member detail that HF-3 modules fill section by section.
package port

import (
	"context"
	"time"
)

// Member is the account summary other modules read.
type Member struct {
	ID        string
	Email     *string
	Phone     *string
	FirstName *string
	Status    string
	Locale    string
	TimeZone  string
	Lat       *float64
	Lng       *float64
	CreatedAt time.Time
}

// Members looks members up.
type Members interface {
	// MemberByID returns the member, or false (a purged tombstone is still found).
	MemberByID(ctx context.Context, id string) (Member, bool, error)
	// MemberByEmail returns the member owning the contact address, or false.
	MemberByEmail(ctx context.Context, email string) (Member, bool, error)
	// IsActiveMember is true only for ACTIVE members (discovery, swipes, likes-you filter on it).
	IsActiveMember(ctx context.Context, id string) (bool, error)
}

// Place is a catalog city (DIS-110).
type Place struct {
	ID          string
	Name        string
	CountryCode string
	Lat         float64
	Lng         float64
}

// Passports answers which members swipe from a passport city (DIS-113, DIS-114).
type Passports interface {
	// AppliedPassports returns the passport city of each member whose passport applies (stored
	// and still entitled); members at home are absent.
	AppliedPassports(ctx context.Context, userIDs []string) (map[string]Place, error)
	// ClearPassport sends the member home (DIS-115: the plan went back to Free); recents stay.
	ClearPassport(ctx context.Context, userID string) error
}
