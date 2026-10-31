package port

import "context"

// SafetyIdentities are the phone and email identities of a member (the contact blocks, SAF-49).
type SafetyIdentities struct {
	Phones []string
	Emails []string
}

// SafetyReads answers the safety module's member reads.
type SafetyReads interface {
	// Exists reports an account that is not purged.
	Exists(ctx context.Context, id string) (bool, error)
	// Shown are the accounts among ids a past contact still shows (SUSPENDED, BANNED and DELETED
	// members are absent, SAF-13), one query, in no set order.
	Shown(ctx context.Context, ids []string) ([]Account, error)
	// Identities are the member's phone and email identities.
	Identities(ctx context.Context, id string) (SafetyIdentities, error)
}
