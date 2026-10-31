package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/paging"
	"api/internal/enum"
	"api/module/matches/model"
)

// LikePreview is a blurred tile with no identity (MAT-27).
type LikePreview struct {
	ImageURL *string `json:"imageUrl"`
}

// LikesYouProfile is one liker, with LIKES_YOU.
type LikesYouProfile struct {
	Profile     json.RawMessage `json:"profile" doc:"The member's public profile (PublicProfile of the profiles module)"`
	IsSuperLike bool            `json:"isSuperLike"`
	LikedAt     time.Time       `json:"likedAt"`
}

// LikesYouPage is MAT-25..28.
type LikesYouPage struct {
	Count    int               `json:"count" doc:"Exact count; the client shows 99+ above 99 (MAT-26)"`
	Previews []LikePreview     `json:"previews" doc:"Up to 10 blurred tiles, or empty for the entitled view"`
	Profiles []LikesYouProfile `json:"profiles" doc:"Only with the LIKES_YOU entitlement; empty otherwise"`
	PageInfo paging.PageInfo   `json:"pageInfo" doc:"Pages profiles; no next page without the entitlement"`
	Unlocked bool              `json:"unlocked" doc:"Whether profiles carries real data"`
}

type likesCursor struct {
	// S is the rank: 2 = super like, 1 = priority like (SUB-39), 0 = other.
	S  int       `json:"s"`
	T  time.Time `json:"t"`
	ID string    `json:"id"`
}

func likeRank(r LikerRow) int {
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
	store Store
	d     Deps
}

// NewLikesYou returns the likes-you reader.
func NewLikesYou(store Store, d Deps) *LikesYou { return &LikesYou{store: store, d: d} }

// Page reads members who liked the viewer, still unswiped, active, not blocked, not matched
// (MAT-25): super likes first, then Platinum likes (SUB-39), then newest.
func (l *LikesYou) Page(ctx context.Context, viewerID string, first int, after string) (LikesYouPage, error) {
	unlocked, err := l.d.Entitlements.Has(ctx, viewerID, enum.PaidFeatureLikesYou)
	if err != nil {
		return LikesYouPage{}, err
	}
	all, err := l.store.Likers(ctx, viewerID, model.LikersCap)
	if err != nil {
		return LikesYouPage{}, err
	}
	ids := make([]string, len(all))
	for i, r := range all {
		ids[i] = r.SwiperID
	}
	blocked, err := l.d.Blocks.BlockedAmong(ctx, viewerID, ids)
	if err != nil {
		return LikesYouPage{}, err
	}
	rows := all[:0:0]
	for _, r := range all {
		if !blocked[r.SwiperID] {
			rows = append(rows, r)
		}
	}
	out := LikesYouPage{Count: len(rows), Previews: []LikePreview{}, Profiles: []LikesYouProfile{}, Unlocked: unlocked}

	if !unlocked {
		tiles := rows[:min(len(rows), model.LikesYouPreviewCount)]
		tileIDs := make([]string, len(tiles))
		for i, r := range tiles {
			tileIDs[i] = r.SwiperID
		}
		urls, err := l.d.Previews.BlurredPreviews(ctx, tileIDs)
		if err != nil {
			return LikesYouPage{}, err
		}
		for _, id := range tileIDs {
			tile := LikePreview{}
			if u, ok := urls[id]; ok {
				tile.ImageURL = &u
			}
			out.Previews = append(out.Previews, tile)
		}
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
	page, err := paging.Build(rows, paging.Input{First: size, After: after}, func(r LikerRow) any {
		return likesCursor{S: likeRank(r), T: r.LikedAt, ID: r.SwiperID}
	})
	if err != nil {
		return LikesYouPage{}, err
	}
	pageIDs := make([]string, len(page.Data))
	for i, r := range page.Data {
		pageIDs[i] = r.SwiperID
	}
	profiles, err := l.d.Profiles.PublicProfiles(ctx, viewerID, pageIDs)
	if err != nil {
		return LikesYouPage{}, err
	}
	for _, r := range page.Data {
		if p, ok := profiles[r.SwiperID]; ok {
			out.Profiles = append(out.Profiles, LikesYouProfile{Profile: p.Card, IsSuperLike: r.IsSuper, LikedAt: r.LikedAt})
		}
	}
	out.PageInfo = page.PageInfo
	return out, nil
}
