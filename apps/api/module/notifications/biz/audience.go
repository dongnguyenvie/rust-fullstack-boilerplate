package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/notifications/model"
	usersport "api/module/users/port"
)

// LivePhotos counts the photos of members (photos).
type LivePhotos interface {
	LivePhotoCounts(ctx context.Context, userIDs []string) (map[string]int, error)
}

// audienceStore is what the audience needs from storage: the consent and suppression rows.
type audienceStore interface {
	// OptedIn are the members among userIDs whose consent is on.
	OptedIn(ctx context.Context, userIDs []string) (map[string]bool, error)
	// SuppressedAmong are the address hashes among hashes that are suppressed.
	SuppressedAmong(ctx context.Context, hashes []string) (map[string]bool, error)
}

// audience is MKT-9 + MKT-8, the step the audience count and the dispatch share: the members of a
// segment who may get marketing mail right now, before the frequency cap. The account side (users)
// and the photo count (photos) come from the providers one page at a time; consent and suppression
// are this module's tables.
type audience struct {
	store audienceStore
	d     Deps
}

// query is the user-side filter of a segment at time now.
func (a audience) query(segment enum.CampaignSegment, now time.Time) usersport.MailAudienceQuery {
	switch segment {
	case enum.CampaignSegmentInactive14Days:
		t := now.AddDate(0, 0, -14)
		return usersport.MailAudienceQuery{InactiveBefore: &t}
	case enum.CampaignSegmentInactive30Days:
		t := now.AddDate(0, 0, -30)
		return usersport.MailAudienceQuery{InactiveBefore: &t}
	case enum.CampaignSegmentNoPhotos:
		t := now.Add(-model.NoPhotosAfterHours * time.Hour)
		return usersport.MailAudienceQuery{OnboardingCreatedBefore: &t}
	}
	return usersport.MailAudienceQuery{}
}

// page returns up to limit eligible members with an id above afterID, in id order; fewer than
// limit means the segment has no more.
func (a audience) page(ctx context.Context, segment enum.CampaignSegment, afterID string, limit int) ([]usersport.MailAudienceMember, error) {
	q := a.query(segment, a.d.Clock.Now())
	var out []usersport.MailAudienceMember
	cursor := afterID
	for len(out) < limit {
		scanned, err := a.d.MailMembers.MailAudience(ctx, q, cursor, model.DispatchBatch)
		if err != nil {
			return nil, err
		}
		if len(scanned) == 0 {
			break
		}
		cursor = scanned[len(scanned)-1].ID
		kept, err := a.eligible(ctx, segment, scanned)
		if err != nil {
			return nil, err
		}
		out = append(out, kept...)
		if len(scanned) < model.DispatchBatch {
			break
		}
	}
	if len(out) > limit {
		out = out[:limit]
	}
	return out, nil
}

// count is the whole audience of a segment.
func (a audience) count(ctx context.Context, segment enum.CampaignSegment) (int, error) {
	n, after := 0, ""
	for {
		batch, err := a.page(ctx, segment, after, model.DispatchBatch)
		if err != nil {
			return 0, err
		}
		n += len(batch)
		if len(batch) < model.DispatchBatch {
			return n, nil
		}
		after = batch[len(batch)-1].ID
	}
}

// eligible keeps the scanned members who opted in, whose address is not suppressed and, for
// NO_PHOTOS, who have fewer than MinPhotos live photos.
func (a audience) eligible(ctx context.Context, segment enum.CampaignSegment, scanned []usersport.MailAudienceMember) ([]usersport.MailAudienceMember, error) {
	ids := make([]string, len(scanned))
	hashes := make([]string, len(scanned))
	for i, m := range scanned {
		ids[i], hashes[i] = m.ID, EmailHash(m.Email)
	}
	opted, err := a.store.OptedIn(ctx, ids)
	if err != nil {
		return nil, err
	}
	suppressed, err := a.store.SuppressedAmong(ctx, hashes)
	if err != nil {
		return nil, err
	}
	var photos map[string]int
	if segment == enum.CampaignSegmentNoPhotos {
		if photos, err = a.d.Photos.LivePhotoCounts(ctx, ids); err != nil {
			return nil, err
		}
	}
	var out []usersport.MailAudienceMember
	for i, m := range scanned {
		if !opted[m.ID] || suppressed[hashes[i]] {
			continue
		}
		if segment == enum.CampaignSegmentNoPhotos && photos[m.ID] >= model.MinPhotos {
			continue
		}
		out = append(out, m)
	}
	return out, nil
}
