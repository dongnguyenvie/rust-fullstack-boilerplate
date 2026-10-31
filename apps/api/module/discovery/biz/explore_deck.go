package biz

import (
	"context"

	"api/module/discovery/model"
)

// ExploreDeck is DIS-131: the deck with one Explore theme's filter; served ids are per theme.
type ExploreDeck struct{ r deckReader }

// NewExploreDeck returns the use case.
func NewExploreDeck(store DeckStore, d Deps) *ExploreDeck {
	return &ExploreDeck{r: newDeckReader(store, d)}
}

// Run is the next page of the theme's deck; an unknown theme is THEME_NOT_FOUND.
func (u *ExploreDeck) Run(ctx context.Context, viewerID, theme string, first int, after string) (DeckPage, error) {
	if _, ok := model.ExploreThemes[theme]; !ok {
		return DeckPage{}, model.ErrThemeNotFound
	}
	return u.r.page(ctx, viewerID, first, after, theme)
}
