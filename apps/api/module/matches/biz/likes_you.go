package biz

import (
	"context"
	"time"

	"api/common/paging"
	"api/internal/enum"
	"api/module/matches/model"
	photosport "api/module/photos/port"
	profilesport "api/module/profiles/port"
	swipesport "api/module/swipes/port"
)

// Entitlements are the plan values of a member (subscriptions).
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
}

// LikePreviews are the blurred main photos (MAT-27, photos module), in the order of userIDs.
type LikePreviews interface {
	BlurPreviews(ctx context.Context, userIDs []string) []photosport.LikePreview
}

// Likers reads the members who liked the viewer (swipes module).
type Likers interface {
	// Likers lists the likers of viewerID the viewer has not swiped, outside exclude: super likes
	// first, then priority likes (SUB-39), then newest; at most limit.
	Likers(ctx context.Context, viewerID string, exclude []string, limit int) ([]swipesport.Liker, error)
}

// ActiveMembers reads which members are ACTIVE (users module).
type ActiveMembers interface {
	ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error)
}

// LikesYouStore is what likes-you needs from storage.
type LikesYouStore interface {
	PartnersStore
}

// LikedYou is one liker, with LIKES_YOU.
type LikedYou struct {
	Profile     profilesport.PublicProfile
	IsSuperLike bool
	LikedAt     time.Time
}

// LikesYouView is MAT-25..28 as the viewer sees it.
type LikesYouView struct {
	// Count is exact; the client shows 99+ above 99 (MAT-26).
	Count int
	// Previews are up to 10 blurred tiles, or empty for the entitled view.
	Previews []photosport.LikePreview
	// Profiles are only filled with the LIKES_YOU entitlement.
	Profiles []LikedYou
	PageInfo paging.PageInfo
	Unlocked bool
}

// likesCursor is the opaque keyset of likes-you (JSON in the cursor, not a wire schema).
type likesCursor struct {
	// S is the rank: 2 = super like, 1 = priority like (SUB-39), 0 = other.
	S  int
	T  time.Time
	ID string
}

func likeRank(r swipesport.Liker) int {
	switch {
	case r.IsSuper:
		return 2
	case r.IsPriority:
		return 1
	default:
		return 0
	}
}

// LikesYou is MAT-25..28: the count and blurred tiles for free members, real public profiles,
// paged, with LIKES_YOU.
type LikesYou struct {
	store LikesYouStore
	d     Deps
}

// NewLikesYou returns the use case.
func NewLikesYou(store LikesYouStore, d Deps) *LikesYou { return &LikesYou{store: store, d: d} }

// Run reads members who liked the viewer, still unswiped, active, not blocked, not matched
// (MAT-25): super likes first, then Platinum likes (SUB-39), then newest.
func (u *LikesYou) Run(ctx context.Context, viewerID string, first int, after string) (LikesYouView, error) {
	unlocked, err := u.d.Entitlements.Has(ctx, viewerID, enum.PaidFeatureLikesYou)
	if err != nil {
		return LikesYouView{}, err
	}
	rows, err := u.likers(ctx, viewerID)
	if err != nil {
		return LikesYouView{}, err
	}
	out := LikesYouView{Count: len(rows), Previews: []photosport.LikePreview{}, Profiles: []LikedYou{}, Unlocked: unlocked}
	if !unlocked {
		tiles := rows[:min(len(rows), model.LikesYouPreviewCount)]
		ids := make([]string, len(tiles))
		for i, r := range tiles {
			ids[i] = r.SwiperID
		}
		out.Previews = append(out.Previews, u.d.Previews.BlurPreviews(ctx, ids)...)
		return out, nil
	}

	size := first
	if size <= 0 {
		size = model.LikesYouPageSize
	}
	size = min(size, model.LikesYouPageMax)
	var c likesCursor
	// A malformed cursor restarts the list.
	if after != "" && paging.Decode(after, &c) == nil && c.ID != "" {
		start := len(rows)
		for i, r := range rows {
			rank := likeRank(r)
			if c.S > rank || (c.S == rank && (r.LikedAt.Before(c.T) || (r.LikedAt.Equal(c.T) && r.SwiperID < c.ID))) {
				start = i
				break
			}
		}
		rows = rows[start:]
	}
	rows = rows[:min(len(rows), size+1)]
	page, err := paging.Build(rows, paging.Input{First: size, After: after}, func(r swipesport.Liker) any {
		return likesCursor{S: likeRank(r), T: r.LikedAt, ID: r.SwiperID}
	})
	if err != nil {
		return LikesYouView{}, err
	}
	ids := make([]string, len(page.Data))
	for i, r := range page.Data {
		ids[i] = r.SwiperID
	}
	profiles, err := u.d.Profiles.PublicProfiles(ctx, viewerID, ids)
	if err != nil {
		return LikesYouView{}, err
	}
	for _, r := range page.Data {
		if p, ok := profiles[r.SwiperID]; ok {
			out.Profiles = append(out.Profiles, LikedYou{Profile: p, IsSuperLike: r.IsSuper, LikedAt: r.LikedAt})
		}
	}
	out.PageInfo = page.PageInfo
	return out, nil
}

// likers are the viewer's likers in rank order: not matched (MAT-6), active members, not blocked.
func (u *LikesYou) likers(ctx context.Context, viewerID string) ([]swipesport.Liker, error) {
	partners, err := u.store.Partners(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	all, err := u.d.Likers.Likers(ctx, viewerID, partners, model.LikersCap)
	if err != nil {
		return nil, err
	}
	ids := make([]string, len(all))
	for i, r := range all {
		ids[i] = r.SwiperID
	}
	active, err := u.d.ActiveMembers.ActiveAmong(ctx, ids)
	if err != nil {
		return nil, err
	}
	blocked, err := u.d.Blocks.BlockedAmong(ctx, viewerID, ids)
	if err != nil {
		return nil, err
	}
	rows := all[:0:0]
	for _, r := range all {
		if active[r.SwiperID] && !blocked[r.SwiperID] {
			rows = append(rows, r)
		}
	}
	return rows, nil
}
