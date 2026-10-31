package biz

import (
	"context"
	"encoding/json"
	"strconv"
	"strings"

	"api/common/paging"
	"api/module/chats/model"
)

// ProviderGif is a GIF as the provider returns it.
type ProviderGif struct {
	Provider string `json:"provider"`
	ID       string `json:"id"`
	URL      string `json:"url"`
	StillURL string `json:"stillUrl"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
	Title    string `json:"title"`
}

// ProviderGifPage is one page of provider results.
type ProviderGifPage struct {
	Gifs []ProviderGif `json:"gifs"`
	// NextOffset is the offset of the next page, nil at the end.
	NextOffset *int `json:"nextOffset"`
}

// GifProvider is CHA-70: GIPHY with a server-side key, or the dev stub.
type GifProvider interface {
	Trending(ctx context.Context, limit, offset int) (ProviderGifPage, error)
	Search(ctx context.Context, query string, limit, offset int, locale string) (ProviderGifPage, error)
	// ByID is CHA-73: the GIF by id, nil when unknown or rated past pg-13.
	ByID(ctx context.Context, id string) (*ProviderGif, error)
}

type gifCursor struct {
	Offset int `json:"offset"`
}

// gifPaging is the page size and offset; a missing or malformed cursor restarts at the first page.
func gifPaging(first int, after string) (limit, offset int) {
	if first <= 0 {
		first = model.GifsPageSize
	}
	limit = min(max(first, 1), model.GifsPageSizeMax)
	var c gifCursor
	if after != "" && paging.Decode(after, &c) == nil {
		offset = min(max(c.Offset, 0), model.GifOffsetMax)
	}
	return limit, offset
}

// TrendingGifs is CHA-72: the provider's trending GIFs, pg-13 or milder.
func (s *Service) TrendingGifs(ctx context.Context, first int, after string) (paging.Page[ChatGif], error) {
	limit, from := gifPaging(first, after)
	key := "chats:gifs:trending:" + strconv.Itoa(limit) + ":" + strconv.Itoa(from)
	return s.cachedGifs(ctx, from, key, func() (ProviderGifPage, error) { return s.gifs.Trending(ctx, limit, from) })
}

// SearchGifs is CHA-72: an empty query is the trending list; searches are rate limited per member.
func (s *Service) SearchGifs(ctx context.Context, userID, query string, first int, after, locale string) (paging.Page[ChatGif], error) {
	q := []rune(strings.TrimSpace(query))
	if len(q) > model.GifQueryMax {
		q = q[:model.GifQueryMax]
	}
	if len(q) == 0 {
		return s.TrendingGifs(ctx, first, after)
	}
	if err := s.consumeGifSearch(ctx, userID); err != nil {
		return paging.Page[ChatGif]{}, err
	}
	limit, from := gifPaging(first, after)
	lang := "en"
	if locale == "vi" {
		lang = "vi"
	}
	text := string(q)
	key := "chats:gifs:search:" + lang + ":" + strconv.Itoa(limit) + ":" + strconv.Itoa(from) + ":" + strings.ToLower(text)
	return s.cachedGifs(ctx, from, key, func() (ProviderGifPage, error) { return s.gifs.Search(ctx, text, limit, from, lang) })
}

// cachedGifs serves a page from the cache (10 minutes per query and page) or the provider; a
// provider failure is an empty page.
func (s *Service) cachedGifs(ctx context.Context, from int, key string, load func() (ProviderGifPage, error)) (paging.Page[ChatGif], error) {
	if raw, ok, err := s.cache.Get(ctx, key); err == nil && ok {
		var p ProviderGifPage
		if json.Unmarshal(raw, &p) == nil {
			return toGifPage(from, p), nil
		}
	}
	p, err := load()
	if err != nil {
		s.log.WarnContext(ctx, "chats: GIF provider failed", "err", err)
		return toGifPage(from, ProviderGifPage{}), nil
	}
	if raw, err := json.Marshal(p); err == nil {
		_ = s.cache.Set(ctx, key, raw, model.GifCacheTTL)
	}
	return toGifPage(from, p), nil
}

func toGifPage(from int, p ProviderGifPage) paging.Page[ChatGif] {
	data := make([]ChatGif, len(p.Gifs))
	for i, g := range p.Gifs {
		data[i] = ChatGif{ID: g.ID, URL: g.URL, StillURL: g.StillURL, Width: g.Width, Height: g.Height, Title: g.Title}
	}
	info := paging.PageInfo{HasNextPage: p.NextOffset != nil, HasPreviousPage: from > 0}
	if len(data) > 0 {
		start, _ := paging.Encode(gifCursor{Offset: from})
		end, _ := paging.Encode(gifCursor{Offset: from + len(data)})
		info.StartCursor, info.EndCursor = &start, &end
	}
	return paging.Page[ChatGif]{Data: data, PageInfo: info}
}
