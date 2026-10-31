package port

import (
	"context"
	"time"
)

// MailMember is what the notifications module reads of a member to send marketing mail or to
// register a push token: the address, the name and locale, and the flags that make a member
// ineligible (MKT-9).
type MailMember struct {
	ID        string
	Email     string
	FirstName *string
	Locale    string
	Status    string
	DeletedAt *time.Time
	IsActive  bool
	IsDemo    bool
}

// MailAudienceQuery narrows the eligible members (MKT-9, MKT-8) to a campaign segment; both nil
// is every eligible member.
type MailAudienceQuery struct {
	// InactiveBefore keeps onboarded members whose last activity (or onboarding completion) is
	// before it.
	InactiveBefore *time.Time
	// OnboardingCreatedBefore keeps members still onboarding who signed up before it.
	OnboardingCreatedBefore *time.Time
}

// MailAudienceMember is one member a campaign may reach.
type MailAudienceMember struct {
	ID     string
	Email  string
	Locale string
}

// NotificationsReads answers the notifications module's member reads (MKT-8..10, MKT-18, NTF-7),
// one query per call.
type NotificationsReads interface {
	// MailMembers are the members among ids; an unknown id is missing.
	MailMembers(ctx context.Context, ids []string) (map[string]MailMember, error)
	// MailMemberIDByEmail is the member with this address, ignoring case.
	MailMemberIDByEmail(ctx context.Context, email string) (string, bool, error)
	// MailAudience are the members passing the user-side part of MKT-9 for the query, with an id
	// above afterID, in id order.
	MailAudience(ctx context.Context, q MailAudienceQuery, afterID string, limit int) ([]MailAudienceMember, error)
}
