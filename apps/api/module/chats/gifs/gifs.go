// Package gifs is the GIF provider of the chats module behind biz.GifProvider (CHA-70..73):
// GIPHY with a server-side key, and the stub for dev without one.
package gifs

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"time"

	"api/module/chats/biz"
	"api/module/chats/model"
)

// allowedRatings are CHA-71: GIPHY ratings from mildest; anything past pg-13 (or unrated) is refused.
var allowedRatings = map[string]bool{"g": true, "pg": true, "pg-13": true}

var giphyID = regexp.MustCompile(`^[A-Za-z0-9]{1,64}$`)

// Giphy is the GIPHY v1 API (CHA-70); the key never leaves the server.
type Giphy struct {
	key    string
	base   string
	client *http.Client
	log    *slog.Logger
}

var _ biz.GifProvider = (*Giphy)(nil)

// NewGiphy returns the provider for apiKey.
func NewGiphy(apiKey string, log *slog.Logger) *Giphy {
	return &Giphy{key: apiKey, base: "https://api.giphy.com/v1/gifs", client: &http.Client{Timeout: 3 * time.Second}, log: log}
}

type giphyImage struct {
	URL    string `json:"url"`
	Width  string `json:"width"`
	Height string `json:"height"`
}

type giphyGif struct {
	ID     string `json:"id"`
	Title  string `json:"title"`
	Rating string `json:"rating"`
	Images struct {
		FixedWidth      giphyImage `json:"fixed_width"`
		FixedWidthStill giphyImage `json:"fixed_width_still"`
	} `json:"images"`
}

type giphyPagination struct {
	TotalCount int `json:"total_count"`
	Count      int `json:"count"`
}

// Trending implements biz.GifProvider.
func (g *Giphy) Trending(ctx context.Context, limit, offset int) (biz.ProviderGifPage, error) {
	return g.page(ctx, "/trending", url.Values{}, limit, offset)
}

// Search implements biz.GifProvider.
func (g *Giphy) Search(ctx context.Context, query string, limit, offset int, locale string) (biz.ProviderGifPage, error) {
	return g.page(ctx, "/search", url.Values{"q": {query}, "lang": {locale}}, limit, offset)
}

// ByID implements biz.GifProvider.
func (g *Giphy) ByID(ctx context.Context, id string) (*biz.ProviderGif, error) {
	if !giphyID.MatchString(id) {
		return nil, nil
	}
	var body struct {
		Data giphyGif `json:"data"`
	}
	if err := g.get(ctx, "/"+id, url.Values{}, &body); err != nil {
		g.log.WarnContext(ctx, "chats: GIPHY lookup failed", "id", id, "err", err)
		return nil, nil
	}
	return toGif(body.Data), nil
}

func (g *Giphy) page(ctx context.Context, path string, params url.Values, limit, offset int) (biz.ProviderGifPage, error) {
	params.Set("limit", strconv.Itoa(limit))
	params.Set("offset", strconv.Itoa(offset))
	var body struct {
		Data       []giphyGif       `json:"data"`
		Pagination *giphyPagination `json:"pagination"`
	}
	if err := g.get(ctx, path, params, &body); err != nil {
		return biz.ProviderGifPage{}, err
	}
	out := biz.ProviderGifPage{Gifs: []biz.ProviderGif{}}
	for _, d := range body.Data {
		if gif := toGif(d); gif != nil {
			out.Gifs = append(out.Gifs, *gif)
		}
	}
	total, count := 0, len(body.Data)
	if body.Pagination != nil {
		total, count = body.Pagination.TotalCount, body.Pagination.Count
	}
	if next := offset + count; len(body.Data) >= limit && next < total {
		out.NextOffset = &next
	}
	return out, nil
}

func (g *Giphy) get(ctx context.Context, path string, params url.Values, dst any) error {
	params.Set("api_key", g.key)
	params.Set("rating", model.GifRating)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, g.base+path+"?"+params.Encode(), nil)
	if err != nil {
		return err
	}
	res, err := g.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode/100 != 2 {
		return fmt.Errorf("HTTP %d", res.StatusCode)
	}
	return json.NewDecoder(res.Body).Decode(dst)
}

func toGif(g giphyGif) *biz.ProviderGif {
	animated, still := g.Images.FixedWidth, g.Images.FixedWidthStill
	if g.ID == "" || !allowedRatings[g.Rating] || animated.URL == "" || still.URL == "" {
		return nil
	}
	return &biz.ProviderGif{
		Provider: "giphy", ID: g.ID, URL: animated.URL, StillURL: still.URL,
		Width: atoiOr(animated.Width, 200), Height: atoiOr(animated.Height, 200), Title: g.Title,
	}
}

func atoiOr(s string, fallback int) int {
	if n, err := strconv.Atoi(s); err == nil && n > 0 {
		return n
	}
	return fallback
}

// Stub is the dev provider (no GIPHY_API_KEY): fixed placeholder images; search rotates the
// list by the query so the picker visibly changes while typing.
type Stub struct{ gifs []biz.ProviderGif }

var _ biz.GifProvider = (*Stub)(nil)

// NewStub returns the dev provider.
func NewStub() *Stub {
	heights := []int{150, 200, 180, 240}
	gifs := make([]biz.ProviderGif, 30)
	for i := range gifs {
		h := heights[i%4]
		u := fmt.Sprintf("https://picsum.photos/seed/hf-gif-%d/200/%d", i+1, h)
		gifs[i] = biz.ProviderGif{Provider: "stub", ID: fmt.Sprintf("stub%d", i+1), URL: u, StillURL: u, Width: 200, Height: h, Title: fmt.Sprintf("Placeholder %d", i+1)}
	}
	return &Stub{gifs: gifs}
}

// Trending implements biz.GifProvider.
func (s *Stub) Trending(_ context.Context, limit, offset int) (biz.ProviderGifPage, error) {
	return slicePage(s.gifs, limit, offset), nil
}

// Search implements biz.GifProvider.
func (s *Stub) Search(_ context.Context, query string, limit, offset int, _ string) (biz.ProviderGifPage, error) {
	shift := 0
	for _, u := range query {
		shift += int(u)
	}
	shift %= len(s.gifs)
	rotated := append(append([]biz.ProviderGif{}, s.gifs[shift:]...), s.gifs[:shift]...)
	return slicePage(rotated[:20], limit, offset), nil
}

// ByID implements biz.GifProvider.
func (s *Stub) ByID(_ context.Context, id string) (*biz.ProviderGif, error) {
	for _, g := range s.gifs {
		if g.ID == id {
			return &g, nil
		}
	}
	return nil, nil
}

func slicePage(gifs []biz.ProviderGif, limit, offset int) biz.ProviderGifPage {
	start := min(offset, len(gifs))
	end := min(offset+limit, len(gifs))
	out := biz.ProviderGifPage{Gifs: append([]biz.ProviderGif{}, gifs[start:end]...)}
	if offset+limit < len(gifs) {
		next := offset + limit
		out.NextOffset = &next
	}
	return out
}
