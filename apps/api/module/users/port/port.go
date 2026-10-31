// Package port is what other modules may import from users: member lookups (support,
// notifications, admin) and the passport cities other modules show (profiles, discovery).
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
	// MembersByID returns the members among ids that exist (one query), in no set order.
	MembersByID(ctx context.Context, ids []string) ([]Member, error)
	// MemberByEmail returns the member owning the contact address, or false.
	MemberByEmail(ctx context.Context, email string) (Member, bool, error)
	// IsActiveMember is true only for ACTIVE members (discovery, swipes, likes-you filter on it).
	IsActiveMember(ctx context.Context, id string) (bool, error)
	// Account returns the member's account fields, or false when there is no such member.
	Account(ctx context.Context, id string) (Account, bool, error)
	// AccountsByID returns the accounts among ids that exist (one query), in no set order.
	AccountsByID(ctx context.Context, ids []string) ([]Account, error)
	// SetInterestedIn saves the genders the member wants to see (PRO-52).
	SetInterestedIn(ctx context.Context, id string, genders []string) error
	// TransitionStatus moves the member from one status to another; false when it was not `from`.
	TransitionStatus(ctx context.Context, id, from, to string) (bool, error)
	// SetStatus sets the status (and the end of a suspension) whatever it was (moderation sanctions).
	SetStatus(ctx context.Context, id, status string, suspendedUntil *time.Time) error
	// ExpiredSuspensions lists SUSPENDED members whose suspension ended before now.
	ExpiredSuspensions(ctx context.Context, now time.Time, limit int) ([]string, error)
	// IdentityValues lists the email and phone identities of the member.
	IdentityValues(ctx context.Context, id string) ([]IdentityValue, error)
	// IdentityChanges lists members whose identities changed after since, oldest first.
	IdentityChanges(ctx context.Context, since time.Time, limit int) ([]IdentityStamp, error)
}

// Account is the account of a member as other modules read it (profiles, safety, moderation).
type Account struct {
	ID             string
	Status         string
	FirstName      *string
	Birthday       *time.Time
	Gender         *string
	InterestedIn   []string
	Lat            *float64
	Lng            *float64
	LastActiveAt   *time.Time
	Locale         string
	SuspendedUntil *time.Time
	OnboardingDone bool
	Purged         bool
}

// IdentityValue is one sign-in identity of a member.
type IdentityValue struct {
	// Kind is "email", "phone" or "subject".
	Kind string
	// Value is the canonical email, E.164 phone or `<provider>:<subject>`.
	Value string
}

// IdentityStamp is a member whose identities changed at ChangedAt.
type IdentityStamp struct {
	UserID    string
	ChangedAt time.Time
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
	// CountryName is the country of a catalog city in the locale ("en" or "vi").
	CountryName(code, locale string) string
	// ClearPassport sends the member home (DIS-115: the plan went back to Free); recents stay.
	ClearPassport(ctx context.Context, userID string) error
}
