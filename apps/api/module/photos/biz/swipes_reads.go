package biz

import "context"

// ApprovedCounts is how many live APPROVED photos each of userIDs has (one read, no URLs signed);
// a member without any is missing (swipes DIS-26, DIS-2).
func (s *Service) ApprovedCounts(ctx context.Context, userIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := s.Store.VisiblePhotos(ctx, userIDs)
	for _, r := range rows {
		out[r.UserID]++
	}
	return out, err
}
