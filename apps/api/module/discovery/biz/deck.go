package biz

import "context"

// Deck is DIS-1..5: the next cards of the signed-in member's deck.
type Deck struct{ r deckReader }

// NewDeck returns the use case.
func NewDeck(store DeckStore, d Deps) *Deck { return &Deck{r: newDeckReader(store, d)} }

// Run is the next page; after is the previous page's endCursor.
func (u *Deck) Run(ctx context.Context, viewerID string, first int, after string) (DeckPage, error) {
	return u.r.page(ctx, viewerID, first, after, "")
}
