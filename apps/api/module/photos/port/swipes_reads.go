package port

import "context"

// ApprovedCounts is how many live APPROVED photos each member has; one without any is missing
// (the swipes module's target rule, DIS-26).
func (a *Adapter) ApprovedCounts(ctx context.Context, userIDs []string) (map[string]int, error) {
	return a.svc.ApprovedCounts(ctx, userIDs)
}
