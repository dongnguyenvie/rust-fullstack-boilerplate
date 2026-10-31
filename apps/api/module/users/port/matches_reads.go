package port

import "context"

// MatchesReads answers member reads, one query per call: who is an ACTIVE member and who is a demo
// member, left out of the admin metrics (ADM-40).
type MatchesReads interface {
	// ActiveAmong is the set of ids that are ACTIVE members (not deleted, suspended or banned).
	ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error)
	// DemoAmong is the set of ids that are demo members.
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}
