package biz

import (
	"context"

	"api/internal/enum"
)

// DeckStore is what the deck providers need from storage.
type DeckStore interface {
	// Swiped is the targets the viewer swiped most recently, at most model.DeckExcludeCap (DIS-3).
	Swiped(ctx context.Context, viewerID string) ([]string, error)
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

// ExcludedUserIDs implements discovery port.ExclusionProvider.
func (d *Deck) ExcludedUserIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.Swiped(ctx, viewerID)
}

// LikedViewerIDs implements discovery port.LikerProvider.
func (d *Deck) LikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.UnswipedSenders(ctx, viewerID, positive)
}

// SuperLikedViewerIDs implements discovery port.LikerProvider: newest super like first.
func (d *Deck) SuperLikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return d.store.UnswipedSenders(ctx, viewerID, []string{string(enum.SwipeActionSuperLike)})
}
