package biz

import (
	"context"
	"encoding/json"
	"strconv"

	"api/common/paging"
	"api/module/chats/model"
)

// ProviderGif is a GIF as the provider returns it.
type ProviderGif struct {
	Provider string
	ID       string
	URL      string
	StillURL string
	Width    int
	Height   int
	Title    string
}

// ProviderGifPage is one page of provider results.
type ProviderGifPage struct {
	Gifs []ProviderGif
	// NextOffset is the offset of the next page, nil at the end.
	NextOffset *int
}

// GifProvider is CHA-70: GIPHY with a server-side key, or the dev stub (module/chats/gifs).
type GifProvider interface {
	Trending(ctx context.Context, limit, offset int) (ProviderGifPage, error)
	Search(ctx context.Context, query string, limit, offset int, locale string) (ProviderGifPage, error)
	// ByID is CHA-73: the GIF by id, nil when unknown or rated past pg-13.
	ByID(ctx context.Context, id string) (*ProviderGif, error)
}

// gifCursor is the opaque offset cursor of a GIF page (JSON in the cursor, not a wire schema).
type gifCursor struct {
	Offset int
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

// trendingGifs is CHA-72: the provider's trending GIFs, pg-13 or milder.
func trendingGifs(ctx context.Context, d Deps, first int, after string) (paging.Page[Gif], error) {
	limit, from := gifPaging(first, after)
	key := "chats:gifs:trending:" + strconv.Itoa(limit) + ":" + strconv.Itoa(from)
	return cachedGifs(ctx, d, from, key, func() (ProviderGifPage, error) { return d.Gifs.Trending(ctx, limit, from) })
}

// cachedGifs serves a page from the cache (10 minutes per query and page) or the provider; a
// provider failure is an empty page.
func cachedGifs(ctx context.Context, d Deps, from int, key string, load func() (ProviderGifPage, error)) (paging.Page[Gif], error) {
	if raw, ok, err := d.Cache.Get(ctx, key); err == nil && ok {
		var p ProviderGifPage
		if json.Unmarshal(raw, &p) == nil {
			return gifPage(from, p), nil
		}
	}
	p, err := load()
	if err != nil {
		d.Log.WarnContext(ctx, "chats: GIF provider failed", "err", err)
		return gifPage(from, ProviderGifPage{}), nil
	}
	if raw, err := json.Marshal(p); err == nil {
		_ = d.Cache.Set(ctx, key, raw, model.GifCacheTTL)
	}
	return gifPage(from, p), nil
}

func gifPage(from int, p ProviderGifPage) paging.Page[Gif] {
	data := make([]Gif, len(p.Gifs))
	for i, g := range p.Gifs {
		data[i] = Gif{ID: g.ID, URL: g.URL, StillURL: g.StillURL, Width: g.Width, Height: g.Height, Title: g.Title}
	}
	info := paging.PageInfo{HasNextPage: p.NextOffset != nil, HasPreviousPage: from > 0}
	if len(data) > 0 {
		start, _ := paging.Encode(gifCursor{Offset: from})
		end, _ := paging.Encode(gifCursor{Offset: from + len(data)})
		info.StartCursor, info.EndCursor = &start, &end
	}
	return paging.Page[Gif]{Data: data, PageInfo: info}
}
