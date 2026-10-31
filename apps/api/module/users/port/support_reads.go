package port

import "context"

// SupportMember is the account behind a signed-in support request (APP-20).
type SupportMember struct {
	// Email is nil when the account has none.
	Email     *string
	FirstName *string
}

// SupportReads answers the support module's member reads, one query per call.
type SupportReads interface {
	// Members returns the account email and first name of the users among ids.
	Members(ctx context.Context, ids []string) (map[string]SupportMember, error)
}
