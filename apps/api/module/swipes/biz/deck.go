package biz

import (
	"context"

	"api/internal/enum"
)

// DeckStore is what the deck providers need from storage.
type DeckStore interface {
	// SwipedAmong is the targets among candidateIDs the viewer swiped (DIS-3): one query on
	// (swiper_id, target_id).
	SwipedAmong(ctx context.Context, viewerID string, candidateIDs []string) ([]string, error)
	// UnswipedSenders are members who sent actions to the viewer and are still unswiped, newest first.
	UnswipedSenders(ctx context.Context, viewerID string, actions []string) ([]string, error)
}

// Deck is DIS-3: anyone the viewer swiped leaves their deck until a rewind deletes the swipe. It
// also feeds the deck boosts: members who liked the viewer (DIS-10) and who super liked them
// (DIS-42), still unswiped. The method names are those of discovery's ExclusionProvider and
// LikerProvider.
type Deck struct{ store DeckStore }

// NewDeck returns the deck provider.
func NewDeck(store DeckStore, _ Deps) *Deck { return &Deck{store: store} }

// ExcludedAmong implements discovery port.ExclusionProvider: the candidates the viewer swiped.
func (d *Deck) ExcludedAmong(ctx context.Context, viewerID string, candidateIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(candidateIDs) == 0 {
		return out, nil
	}
	swiped, err := d.store.SwipedAmong(ctx, viewerID, candidateIDs)
	for _, id := range swiped {
		out[id] = true
	}
	return out, err
}

// LikedViewerIDs implements discovery port.LikerProvider.
func (d *Deck) LikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.UnswipedSenders(ctx, viewerID, positive)
}

// SuperLikedViewerIDs implements discovery port.LikerProvider: newest super like first.
func (d *Deck) SuperLikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.UnswipedSenders(ctx, viewerID, []string{string(enum.SwipeActionSuperLike)})
}
