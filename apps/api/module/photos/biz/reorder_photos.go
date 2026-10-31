package biz

import (
	"context"

	"api/module/photos/model"
)

// ReorderPhotos takes the complete ordered list of the member's photo ids (PRO-22).
func (s *Service) ReorderPhotos(ctx context.Context, userID string, photoIDs []string) ([]Photo, error) {
	var rows []model.Photo
	err := s.Store.Locked(ctx, photoLock(userID), func(tx Store) error {
		current, err := tx.ActivePhotos(ctx, userID)
		if err != nil {
			return err
		}
		known := make(map[string]bool, len(current))
		for _, p := range current {
			known[p.ID] = true
		}
		seen := make(map[string]bool, len(photoIDs))
		if len(photoIDs) != len(known) {
			return model.ErrInvalidOrder
		}
		for _, id := range photoIDs {
			if !known[id] || seen[id] {
				return model.ErrInvalidOrder
			}
			seen[id] = true
		}
		// No unique index on position, so rows can be rewritten in place.
		now := s.Clock.Now()
		for position, id := range photoIDs {
			if err := tx.SetPosition(ctx, id, position, now); err != nil {
				return err
			}
		}
		rows, err = tx.ActivePhotos(ctx, userID)
		return err
	})
	if err != nil {
		return nil, err
	}
	return s.photoDTOs(ctx, rows)
}

// compactPositions rewrites positions 0..n-1 in the current order (inside a Locked tx).
func (s *Service) compactPositions(ctx context.Context, tx Store, userID string) error {
	rows, err := tx.ActivePhotos(ctx, userID)
	if err != nil {
		return err
	}
	now := s.Clock.Now()
	for position, row := range rows {
		if row.Position != position {
			if err := tx.SetPosition(ctx, row.ID, position, now); err != nil {
				return err
			}
		}
	}
	return nil
}

// CompactPositions closes the gaps of a member's photo set (moderation, after it removes a photo).
func (s *Service) CompactPositions(ctx context.Context, userID string) error {
	return s.Store.Locked(ctx, photoLock(userID), func(tx Store) error {
		return s.compactPositions(ctx, tx, userID)
	})
}
