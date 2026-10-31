package biz

import "context"

// MyPhotos are all of the owner's photos, every moderation status, in order (PRO-25).
func (s *Service) MyPhotos(ctx context.Context, userID string) ([]Photo, error) {
	rows, err := s.Store.ActivePhotos(ctx, userID)
	if err != nil {
		return nil, err
	}
	return s.photoDTOs(ctx, rows)
}

// VisiblePhotos is what other members may see (PRO-25, MOD-2): APPROVED photos only, in position
// order, by user id; members without one are absent. One query for the batch.
func (s *Service) VisiblePhotos(ctx context.Context, userIDs []string) (map[string][]Photo, error) {
	result := map[string][]Photo{}
	if len(userIDs) == 0 {
		return result, nil
	}
	rows, err := s.Store.VisiblePhotos(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		p, err := s.photoDTO(ctx, r)
		if err != nil {
			return nil, err
		}
		result[r.UserID] = append(result[r.UserID], p)
	}
	return result, nil
}
