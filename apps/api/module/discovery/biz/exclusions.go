package biz

import "context"

// likerSet are the viewer's unswiped likers (DIS-10) and super likers, newest first (DIS-42).
type likerSet struct {
	liked, superLiked []string
	isLiked, isSuper  map[string]bool
}

// exclusionReader merges the deck exclusions other modules provide (DIS-3) and reads the
// viewer's likers, shared by the decks and Top Picks.
type exclusionReader struct{ d Deps }

// excluded is every id a provider excludes, deduplicated.
func (e exclusionReader) excluded(ctx context.Context, viewerID string) ([]string, error) {
	var lists [][]string
	for _, p := range e.d.Exclusions {
		ids, err := p.ExcludedUserIDs(ctx, viewerID)
		if err != nil {
			return nil, err
		}
		lists = append(lists, ids)
	}
	return unique(lists...), nil
}

// likers reads the likers and the super likers.
func (e exclusionReader) likers(ctx context.Context, viewerID string) (likerSet, error) {
	liked, err := e.d.Likers.LikedViewerIDs(ctx, viewerID)
	if err != nil {
		return likerSet{}, err
	}
	superLiked, err := e.d.Likers.SuperLikedViewerIDs(ctx, viewerID)
	if err != nil {
		return likerSet{}, err
	}
	return likerSet{liked: liked, superLiked: superLiked, isLiked: setOf(liked), isSuper: setOf(superLiked)}, nil
}

// unique concatenates lists keeping the first occurrence of each id, in order.
func unique(lists ...[]string) []string {
	seen := map[string]bool{}
	out := []string{}
	for _, list := range lists {
		for _, id := range list {
			if !seen[id] {
				seen[id] = true
				out = append(out, id)
			}
		}
	}
	return out
}

func setOf(ids []string) map[string]bool {
	out := make(map[string]bool, len(ids))
	for _, id := range ids {
		out[id] = true
	}
	return out
}

func keys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	return out
}
