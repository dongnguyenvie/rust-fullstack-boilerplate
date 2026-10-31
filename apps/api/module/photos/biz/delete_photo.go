package biz

import (
	"context"

	"api/internal/enum"
	"api/module/photos/model"
)

// DeletePhoto soft-deletes one of the member's photos and closes the gap. After onboarding the
// member keeps at least PhotosMin usable photos; removing a rejected one never lowers that count
// (PRO-23). The files cleanup removes the original in the background.
func (s *Service) DeletePhoto(ctx context.Context, userID, photoID string) error {
	minimum, err := s.Members.OnboardingCompleted(ctx, userID)
	if err != nil {
		return err
	}
	var fileID string
	err = s.Store.Locked(ctx, photoLock(userID), func(tx Store) error {
		photo, err := tx.LivePhoto(ctx, userID, photoID)
		if err != nil {
			return err
		}
		if photo == nil {
			return model.ErrNotFound
		}
		if photo.ModerationStatus != enum.PhotoModerationStatusRejected && minimum {
			usable, err := tx.CountUsable(ctx, userID)
			if err != nil {
				return err
			}
			if usable-1 < model.PhotosMin {
				return model.ErrPhotosMin
			}
		}
		if _, err := tx.SoftDeletePhoto(ctx, photo.ID, s.Clock.Now()); err != nil {
			return err
		}
		fileID = photo.FileID
		return s.compactPositions(ctx, tx, userID)
	})
	if err != nil {
		return err
	}
	s.releaseFile(ctx, fileID)
	s.deleteBlur(ctx, userID, photoID)
	return nil
}

// RemoveRejected takes off a photo still REJECTED 30 days after the decision (MOD-7, moderation's
// purge); false when the owner already deleted it or it is no longer rejected.
func (s *Service) RemoveRejected(ctx context.Context, photoID string) (bool, error) {
	photo, err := s.Store.RejectedPhoto(ctx, photoID)
	if err != nil || photo == nil {
		return false, err
	}
	removed := false
	err = s.Store.Locked(ctx, photoLock(photo.UserID), func(tx Store) error {
		again, err := tx.RejectedPhoto(ctx, photoID)
		if err != nil || again == nil {
			return err
		}
		if removed, err = tx.SoftDeletePhoto(ctx, photoID, s.Clock.Now()); err != nil || !removed {
			return err
		}
		return s.compactPositions(ctx, tx, photo.UserID)
	})
	if err != nil || !removed {
		return false, err
	}
	s.releaseFile(ctx, photo.FileID)
	s.deleteBlur(ctx, photo.UserID, photoID)
	return true, nil
}

// releaseFile hands a file to the orphan cleanup; a failure is logged (the cleanup also finds
// files no live row points at).
func (s *Service) releaseFile(ctx context.Context, fileID string) {
	if fileID == "" {
		return
	}
	if err := s.Files.Release(ctx, fileID); err != nil {
		s.Log.WarnContext(ctx, "photos: release file failed", "fileId", fileID, "err", err)
	}
}
