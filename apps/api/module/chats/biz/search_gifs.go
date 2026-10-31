package biz

import (
	"context"
	"strconv"
	"strings"

	"api/common/paging"
	"api/module/chats/model"
)

// SearchGifs is CHA-72: GIF search; an empty query is the trending list. Searches are rate
// limited per member.
type SearchGifs struct{ d Deps }

// NewSearchGifs returns the use case.
func NewSearchGifs(_ Store, d Deps) *SearchGifs { return &SearchGifs{d: d} }

// Run reads one page of results in locale (en or vi).
func (u *SearchGifs) Run(ctx context.Context, userID, query string, first int, after, locale string) (paging.Page[Gif], error) {
	q := []rune(strings.TrimSpace(query))
	if len(q) > model.GifQueryMax {
		q = q[:model.GifQueryMax]
	}
	if len(q) == 0 {
		return trendingGifs(ctx, u.d, first, after)
	}
	if err := consumeGifSearch(ctx, u.d, userID); err != nil {
		return paging.Page[Gif]{}, err
	}
	limit, from := gifPaging(first, after)
	lang := "en"
	if locale == "vi" {
		lang = "vi"
	}
	text := string(q)
	key := "chats:gifs:search:" + lang + ":" + strconv.Itoa(limit) + ":" + strconv.Itoa(from) + ":" + strings.ToLower(text)
	return cachedGifs(ctx, u.d, from, key, func() (ProviderGifPage, error) { return u.d.Gifs.Search(ctx, text, limit, from, lang) })
}
