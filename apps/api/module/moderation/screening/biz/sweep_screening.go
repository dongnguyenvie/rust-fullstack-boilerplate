package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
	photosport "api/module/photos/port"
)

// What one sweep re-queues at most, and the page it reads pending media in.
const (
	sweepStuckMax      = 500
	sweepUnscreenedMax = 400
	sweepPage          = 500
)

// SweepScreeningStore is what the sweep needs from storage.
type SweepScreeningStore interface {
	ScreeningsStore
	StuckScreenings(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error)
	// ScreenedAmong is the set of photo (video when video) ids that have a screening row.
	ScreenedAmong(ctx context.Context, video bool, ids []string) (map[string]bool, error)
}

// PendingMedia pages the live PENDING photos and videos (photos).
type PendingMedia interface {
	PendingMedia(ctx context.Context, video bool, before time.Time, afterID string, limit int) ([]photosport.ModerationMedia, error)
}

// SweepScreening re-adds lost jobs and screens pending media that has no screening row (MOD-3,
// MOD-30); the 10-minute schedule runs it.
type SweepScreening struct {
	store      SweepScreeningStore
	d          Deps
	screenings screenings
}

// NewSweepScreening returns the use case.
func NewSweepScreening(store SweepScreeningStore, d Deps) *SweepScreening {
	return &SweepScreening{store: store, d: d, screenings: screenings{store: store, d: d}}
}

// Run sweeps once.
func (u *SweepScreening) Run(ctx context.Context) error {
	cutoff := u.d.Clock.Now().Add(-model.SweepMinAge)
	stuck, err := u.store.StuckScreenings(ctx, cutoff, sweepStuckMax)
	if err != nil {
		return err
	}
	for _, r := range stuck {
		if err := u.screenings.requeue(ctx, r.ID); err != nil {
			return err
		}
	}
	for _, video := range []bool{false, true} {
		pending, err := u.unscreened(ctx, video, cutoff)
		if err != nil {
			return err
		}
		for _, m := range pending {
			if err := u.screenings.open(ctx, m, enum.ModerationPriorityNormal); err != nil {
				return err
			}
		}
	}
	return nil
}

// unscreened are up to sweepUnscreenedMax pending photos (videos) created before cutoff that no
// screening row names: the photos module pages its pending media, the screening rows filter them.
func (u *SweepScreening) unscreened(ctx context.Context, video bool, cutoff time.Time) ([]media, error) {
	var out []media
	after := ""
	for len(out) < sweepUnscreenedMax {
		page, err := u.d.PendingMedia.PendingMedia(ctx, video, cutoff, after, sweepPage)
		if err != nil || len(page) == 0 {
			return out, err
		}
		ids := make([]string, len(page))
		for i, m := range page {
			ids[i] = m.ID
		}
		screened, err := u.store.ScreenedAmong(ctx, video, ids)
		if err != nil {
			return nil, err
		}
		for _, m := range page {
			if !screened[m.ID] && len(out) < sweepUnscreenedMax {
				out = append(out, mediaOf(m))
			}
		}
		if len(page) < sweepPage {
			break
		}
		after = page[len(page)-1].ID
	}
	return out, nil
}
