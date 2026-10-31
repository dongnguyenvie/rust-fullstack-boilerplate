package biz

import (
	"context"
	"time"

	"api/common/paging"
	"api/internal/enum"
	profilesport "api/module/profiles/port"
	"api/module/swipes/model"
)

// PairMatches reports which members the viewer already matched (matches module).
type PairMatches interface {
	// MatchedAmong is the set of otherIDs viewerID has a match with, active or ended.
	MatchedAmong(ctx context.Context, viewerID string, otherIDs []string) (map[string]bool, error)
}

// SentLikesStore is what sent likes need from storage.
type SentLikesStore interface {
	SentLikes(ctx context.Context, swiperID string, since time.Time, limit int) ([]SentLikeRow, error)
}

// SentLikeRow is one like the member sent.
type SentLikeRow struct {
	TargetID  string
	Action    string
	CreatedAt time.Time
}

// SentLikeView is SUB-40: one like the Platinum member sent in the last 7 days.
type SentLikeView struct {
	Profile     profilesport.PublicProfile
	IsSuperLike bool
	LikedAt     time.Time
}

// sentCursor is the position after a row; its fields are untagged (no json in biz).
type sentCursor struct {
	T  time.Time
	ID string
}

// SentLikes are the likes the member sent and that still wait for an answer (SUB-40).
type SentLikes struct {
	store SentLikesStore
	d     Deps
}

// NewSentLikes returns the use case.
func NewSentLikes(store SentLikesStore, d Deps) *SentLikes { return &SentLikes{store: store, d: d} }

// Run is SUB-40, with SENT_LIKES; first is capped at SentLikesPageMax.
func (s *SentLikes) Run(ctx context.Context, userID string, first int, after string) (paging.Page[SentLikeView], error) {
	ok, err := s.d.Entitlements.Has(ctx, userID, enum.PaidFeatureSentLikes)
	if err != nil {
		return paging.Page[SentLikeView]{}, err
	}
	if !ok {
		return paging.Page[SentLikeView]{}, entitlementRequired(enum.PaidFeatureSentLikes)
	}
	size := first
	if size <= 0 {
		size = model.SentLikesPageSize
	}
	size = min(size, model.SentLikesPageMax)
	rows, err := s.store.SentLikes(ctx, userID, s.d.Clock.Now().AddDate(0, 0, -model.SentLikesDays), model.SentLikesCap)
	if err != nil {
		return paging.Page[SentLikeView]{}, err
	}
	targets := make([]string, len(rows))
	for i, r := range rows {
		targets[i] = r.TargetID
	}
	blocked, err := s.d.Blocks.BlockedAmong(ctx, userID, targets)
	if err != nil {
		return paging.Page[SentLikeView]{}, err
	}
	// Only ACTIVE members who are not matched yet wait for an answer.
	active, err := s.d.Members.ActiveAmong(ctx, targets)
	if err != nil {
		return paging.Page[SentLikeView]{}, err
	}
	matched, err := s.d.Matches.MatchedAmong(ctx, userID, targets)
	if err != nil {
		return paging.Page[SentLikeView]{}, err
	}
	visible := rows[:0:0]
	for _, r := range rows {
		if !blocked[r.TargetID] && active[r.TargetID] && !matched[r.TargetID] {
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
		return paging.Page[SentLikeView]{}, err
	}
	ids := make([]string, len(page.Data))
	for i, r := range page.Data {
		ids[i] = r.TargetID
	}
	profiles, err := s.d.Profiles.PublicProfiles(ctx, userID, ids)
	if err != nil {
		return paging.Page[SentLikeView]{}, err
	}
	items := []SentLikeView{}
	for _, r := range page.Data {
		if p, ok := profiles[r.TargetID]; ok {
			items = append(items, SentLikeView{Profile: p, IsSuperLike: r.Action == string(enum.SwipeActionSuperLike), LikedAt: r.CreatedAt})
		}
	}
	return paging.Page[SentLikeView]{Data: items, PageInfo: page.PageInfo}, nil
}
