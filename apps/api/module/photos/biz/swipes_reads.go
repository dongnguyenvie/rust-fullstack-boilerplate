package biz

import "context"

// ApprovedCounts is how many live APPROVED photos each member has, in one read with no URLs signed;
// a member without any is missing (swipes DIS-26, DIS-2).
type ApprovedCounts struct{ store VisiblePhotosStore }

// NewApprovedCounts returns the use case.
func NewApprovedCounts(store VisiblePhotosStore) *ApprovedCounts {
	return &ApprovedCounts{store: store}
}

// Run is the count per id of userIDs.
func (u *ApprovedCounts) Run(ctx context.Context, userIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.VisiblePhotos(ctx, userIDs)
	for _, r := range rows {
		out[r.UserID]++
	}
	return out, err
}
