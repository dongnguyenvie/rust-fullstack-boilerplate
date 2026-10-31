package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/paging"
	"api/internal/enum"
	"api/module/swipes/model"
)

// SentLikeRow is one like the member sent that has no match yet.
type SentLikeRow struct {
	TargetID  string
	Action    string
	CreatedAt time.Time
}

// SentLike is SUB-40: one like the Platinum member sent in the last 7 days.
type SentLike struct {
	Profile     json.RawMessage `json:"profile" doc:"The member's public profile (PublicProfile of the profiles module)"`
	IsSuperLike bool            `json:"isSuperLike"`
	LikedAt     time.Time       `json:"likedAt"`
}

type sentCursor struct {
	T  time.Time `json:"t"`
	ID string    `json:"id"`
}

// SentLikes are the likes the member sent and that still wait for an answer (SUB-40).
type SentLikes struct {
	store Store
	d     Deps
}

// NewSentLikes returns the sent-likes reader.
func NewSentLikes(store Store, d Deps) *SentLikes { return &SentLikes{store: store, d: d} }

// List is SUB-40, with SENT_LIKES; first is capped at SentLikesPageMax.
func (s *SentLikes) List(ctx context.Context, userID string, first int, after string) (paging.Page[SentLike], error) {
	ok, err := s.d.Entitlements.Has(ctx, userID, enum.PaidFeatureSentLikes)
	if err != nil {
		return paging.Page[SentLike]{}, err
	}
	if !ok {
		return paging.Page[SentLike]{}, entitlementRequired(enum.PaidFeatureSentLikes)
	}
	size := first
	if size <= 0 {
		size = model.SentLikesPageSize
	}
	size = min(size, model.SentLikesPageMax)
	rows, err := s.store.SentLikes(ctx, userID, s.d.Clock.Now().AddDate(0, 0, -model.SentLikesDays), model.SentLikesCap)
	if err != nil {
		return paging.Page[SentLike]{}, err
	}
	targets := make([]string, len(rows))
	for i, r := range rows {
		targets[i] = r.TargetID
	}
	blocked, err := s.d.Blocks.BlockedAmong(ctx, userID, targets)
	if err != nil {
		return paging.Page[SentLike]{}, err
	}
	visible := rows[:0:0]
	for _, r := range rows {
		if !blocked[r.TargetID] {
			visible = append(visible, r)
		}
	}
	// A malformed cursor restarts the list.
	var c sentCursor
	if after != "" && paging.Decode(after, &c) == nil && c.ID != "" {
		start := len(visible)
		for i, r := range visible {
			if r.CreatedAt.Before(c.T) || (r.CreatedAt.Equal(c.T) && r.TargetID < c.ID) {
				start = i
				break
			}
		}
		visible = visible[start:]
	}
	visible = visible[:min(len(visible), size+1)]
	page, err := paging.Build(visible, paging.Input{First: size, After: after}, func(r SentLikeRow) any {
		return sentCursor{T: r.CreatedAt, ID: r.TargetID}
	})
	if err != nil {
		return paging.Page[SentLike]{}, err
	}
	ids := make([]string, len(page.Data))
	for i, r := range page.Data {
		ids[i] = r.TargetID
	}
	profiles, err := s.d.Profiles.PublicProfiles(ctx, userID, ids)
	if err != nil {
		return paging.Page[SentLike]{}, err
	}
	items := []SentLike{}
	for _, r := range page.Data {
		if p, ok := profiles[r.TargetID]; ok {
			items = append(items, SentLike{Profile: p.Card, IsSuperLike: r.Action == string(enum.SwipeActionSuperLike), LikedAt: r.CreatedAt})
		}
	}
	return paging.Page[SentLike]{Data: items, PageInfo: page.PageInfo}, nil
}
