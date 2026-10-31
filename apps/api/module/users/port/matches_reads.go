package port

import "context"

// MatchesReads answers the matches module's member reads, one query per call: who may appear in
// likes-you (MAT-25) and who is a demo member, left out of the MATCHES metric (ADM-40).
type MatchesReads interface {
	// ActiveAmong is the set of ids that are ACTIVE members (not deleted, suspended or banned).
	ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error)
	// DemoAmong is the set of ids that are demo members.
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}
