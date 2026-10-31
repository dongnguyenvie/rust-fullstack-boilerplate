package biz

import (
	"context"

	"api/common/paging"
)

// TrendingGifs is CHA-72: the provider's trending GIFs, pg-13 or milder.
type TrendingGifs struct{ d Deps }

// NewTrendingGifs returns the use case.
func NewTrendingGifs(_ Store, d Deps) *TrendingGifs { return &TrendingGifs{d: d} }

// Run reads one page.
func (u *TrendingGifs) Run(ctx context.Context, first int, after string) (paging.Page[Gif], error) {
	return trendingGifs(ctx, u.d, first, after)
}
