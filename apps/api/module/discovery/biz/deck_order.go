package biz

import (
	"cmp"
	"context"
	"crypto/md5" //nolint:gosec // a deterministic shuffle seed, not a security use
	"encoding/binary"
	"slices"
	"time"

	"api/module/discovery/model"
	usersport "api/module/users/port"
)

// deckRow is one ordered candidate of a deck page.
type deckRow struct {
	ID         string
	DistanceKm float64
	Boosted    bool
	// BoostRank orders the boosted members who did not super like the viewer (DIS-103).
	BoostRank int
}

// deckOrder is DIS-10, DIS-42, DIS-103 over one rung: the super likers (newest first), then up to
// cap members with a running Boost, then a share of the likers, then by how recently active
// (24 h / 7 d / 30 d), each bucket by distance blurred with a per-viewer, per-day jitter. Only the
// boosts are read by id; each bucket is read in blurred order and only as far as the page needs,
// so a deck never ranks every candidate in range.
type deckOrder struct {
	store      DeckStore
	candidates candidateReader
	now        time.Time
	viewerID   string
	day        string
}

// rows is at most limit ordered candidates of q.
func (o deckOrder) rows(ctx context.Context, q CandidateQuery, l likerSet, boostedCap, limit int) ([]deckRow, error) {
	head, ranks, err := o.head(ctx, q, l, boostedCap)
	if err != nil || len(head) >= limit {
		return head[:min(len(head), limit)], err
	}
	placed := map[string]bool{}
	for _, r := range head {
		placed[r.ID] = true
	}
	out := head
	var before time.Time
	for _, age := range model.DeckActiveBuckets {
		w := scanWindow{from: o.now.Add(-age), before: before}
		rows, err := o.bucket(ctx, q, w, placed, ranks, limit-len(out))
		if err != nil {
			return nil, err
		}
		if out = append(out, rows...); len(out) >= limit {
			break
		}
		before = w.from
	}
	return out, nil
}

// head is the front of the deck: super likers by recency, boosted members up to the cap by their
// Boost rank, likers whose jitter falls in the front share; ranks are the Boost ranks of every
// boosted candidate.
func (o deckOrder) head(ctx context.Context, q CandidateQuery, l likerSet, boostedCap int) ([]deckRow, map[string]int, error) {
	running, err := o.store.RunningBoosts(ctx)
	if err != nil {
		return nil, nil, err
	}
	boosted := setOf(running)
	found, err := o.candidates.among(ctx, q, unique(l.superLiked, l.liked, running))
	if err != nil {
		return nil, nil, err
	}
	var ranked []Candidate
	for _, c := range found {
		if boosted[c.ID] && !l.isSuper[c.ID] {
			ranked = append(ranked, c)
		}
	}
	slices.SortFunc(ranked, func(a, b Candidate) int {
		return cmp.Or(cmp.Compare(o.jitter("boost", a.ID), o.jitter("boost", b.ID)), cmp.Compare(a.ID, b.ID))
	})
	ranks := make(map[string]int, len(ranked))
	for i, c := range ranked {
		ranks[c.ID] = i + 1
	}
	type front struct {
		row        deckRow
		class, key int
		blurred    float64
	}
	var rows []front
	for _, c := range found {
		f := front{row: deckRow{ID: c.ID, DistanceKm: c.DistanceKm, Boosted: boosted[c.ID], BoostRank: ranks[c.ID]}, blurred: o.blurred(c)}
		switch {
		case l.isSuper[c.ID]:
			f.class, f.key = 0, slices.Index(l.superLiked, c.ID)
		case ranks[c.ID] > 0 && ranks[c.ID] <= boostedCap:
			f.class, f.key = 1, ranks[c.ID]
		case l.isLiked[c.ID] && o.jitter("liked", c.ID) < model.LikedYouFrontShare:
			f.class = 2
		default:
			continue // ordered with everyone else in its recency bucket
		}
		rows = append(rows, f)
	}
	slices.SortFunc(rows, func(a, b front) int {
		return cmp.Or(cmp.Compare(a.class, b.class), cmp.Compare(a.key, b.key), cmp.Compare(a.blurred, b.blurred), cmp.Compare(a.row.ID, b.row.ID))
	})
	out := make([]deckRow, len(rows))
	for i, f := range rows {
		out[i] = f.row
	}
	return out, ranks, nil
}

// bucket is the next need candidates of one recency window by blurred distance. The scan comes in
// blurred order of the nearest distance (the same jitter, applied in the database), and a
// candidate's blurred distance is never below its blurred nearest one (the deck distance is never
// below the nearest), so every unread candidate ranks after the scan's last row: a read candidate
// at or before that row can never be overtaken, and the scan stops once need of them are read.
// Ties in distance (a crowd at one point) page by id like any other key, so a deck reads about one
// page however many members share a distance.
func (o deckOrder) bucket(ctx context.Context, q CandidateQuery, w scanWindow, placed map[string]bool, ranks map[string]int, need int) ([]deckRow, error) {
	type pooled struct {
		c       Candidate
		blurred float64
	}
	var pool []pooled
	var after *usersport.DiscoveryCursor
	blur := &usersport.DiscoveryBlur{Seed: jitterSeed(o.viewerID, o.day, "dist"), Low: blurLow, Jitter: model.DistanceJitter}
	size := max(model.ScanPageMin, need*model.ScanPageFactor)
	for {
		page, err := o.candidates.scan(ctx, q, w, blur, after, size)
		if err != nil {
			return nil, err
		}
		for _, c := range page.candidates {
			if !placed[c.ID] {
				pool = append(pool, pooled{c: c, blurred: o.blurred(c)})
			}
		}
		slices.SortFunc(pool, func(a, b pooled) int {
			return cmp.Or(cmp.Compare(a.blurred, b.blurred), cmp.Compare(a.c.ID, b.c.ID))
		})
		settled := len(pool)
		if n := page.next; n != nil {
			settled, _ = slices.BinarySearchFunc(pool, *n, func(p pooled, last usersport.DiscoveryCursor) int {
				if cmp.Or(cmp.Compare(p.blurred, last.OrderKm), cmp.Compare(p.c.ID, last.ID)) <= 0 {
					return -1
				}
				return 1
			})
		}
		if page.next == nil || settled >= need {
			out := make([]deckRow, 0, min(need, settled))
			for _, p := range pool[:min(need, settled)] {
				out = append(out, deckRow{ID: p.c.ID, DistanceKm: p.c.DistanceKm, Boosted: ranks[p.c.ID] > 0, BoostRank: ranks[p.c.ID]})
			}
			return out, nil
		}
		after = page.next
	}
}

// blurLow is the low end of DIS-10's blur factor (1 − J/2).
const blurLow = 1 - model.DistanceJitter/2

// blurred is DIS-10's distance: km × (1 − J/2 … 1 + J/2), the same all day for one viewer. Each
// step rounds once (the explicit conversion stops a fused multiply-add), so it equals the order
// key the users scan computes for the same km (usersport.DiscoveryBlur).
func (o deckOrder) blurred(c Candidate) float64 {
	return c.DistanceKm * (blurLow + float64(model.DistanceJitter*o.jitter("dist", c.ID)))
}

// jitter is a deterministic 0..1 per (viewer, day, salt, candidate): the same order all day, a
// different one the next day.
func (o deckOrder) jitter(salt, id string) float64 {
	return dayJitter(o.viewerID, o.day, salt, id)
}

// jitterSeed is the md5 prefix of dayJitter; the users scan hashes it with the id
// (usersport.DiscoveryBlur).
func jitterSeed(viewerID, day, salt string) string { return viewerID + day + salt }

func dayJitter(viewerID, day, salt, id string) float64 {
	sum := md5.Sum([]byte(jitterSeed(viewerID, day, salt) + id)) //nolint:gosec // see the import
	return float64(binary.BigEndian.Uint32(sum[:4])) / 4294967296.0
}
