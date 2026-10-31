package storage

import (
	"context"
	"fmt"
	"net/url"
	"strings"
	"time"

	"api/module/profiles/biz"
	"api/module/profiles/model"
)

// SpotifyStub is the development Spotify (PRO-167): the authorize URL goes straight back to the
// callback with code=stub, and every call returns fixed artists and tracks.
type SpotifyStub struct{}

var _ biz.SpotifyAPI = SpotifyStub{}

func strPtr(s string) *string { return &s }

var (
	stubArtists = func() []model.SpotifyArtist {
		names := []string{"Đen Vâu", "Sơn Tùng M-TP", "Taylor Swift", "Hoàng Thùy Linh", "The Weeknd", "Mỹ Tâm", "Billie Eilish", "Vũ."}
		out := make([]model.SpotifyArtist, 0, len(names))
		for i, n := range names {
			out = append(out, model.SpotifyArtist{
				ID: fmt.Sprintf("stub-artist-%d", i+1), Name: n,
				ImageURL: strPtr(fmt.Sprintf("https://picsum.photos/seed/artist%d/300", i+1)),
			})
		}
		return out
	}()
	stubTracks = func() []model.SpotifyTrack {
		pairs := [][2]string{
			{"Mang Tiền Về Cho Mẹ", "Đen Vâu"}, {"Hãy Trao Cho Anh", "Sơn Tùng M-TP"}, {"Cruel Summer", "Taylor Swift"},
			{"See Tình", "Hoàng Thùy Linh"}, {"Blinding Lights", "The Weeknd"}, {"Đông Kiếm Em", "Vũ."},
		}
		out := make([]model.SpotifyTrack, 0, len(pairs))
		for i, p := range pairs {
			out = append(out, model.SpotifyTrack{
				ID: fmt.Sprintf("stub-track-%d", i+1), Title: p[0], Artists: []string{p[1]},
				ImageURL: strPtr(fmt.Sprintf("https://picsum.photos/seed/track%d/300", i+1)),
			})
		}
		return out
	}()
)

// AuthorizeURL implements biz.SpotifyAPI.
func (SpotifyStub) AuthorizeURL(state, _, redirectURI string) string {
	return redirectURI + "?" + url.Values{"code": {"stub"}, "state": {state}}.Encode()
}

func (SpotifyStub) tokens() biz.SpotifyTokens {
	return biz.SpotifyTokens{AccessToken: "stub", RefreshToken: "stub", ExpiresAt: time.Now().Add(time.Hour), Scopes: model.SpotifyScopes}
}

// ExchangeCode implements biz.SpotifyAPI.
func (s SpotifyStub) ExchangeCode(context.Context, string, string, string) (biz.SpotifyTokens, error) {
	return s.tokens(), nil
}

// Refresh implements biz.SpotifyAPI.
func (s SpotifyStub) Refresh(context.Context, string) (biz.SpotifyTokens, error) {
	return s.tokens(), nil
}

// Me implements biz.SpotifyAPI.
func (SpotifyStub) Me(context.Context, string) (biz.SpotifyMe, error) {
	return biz.SpotifyMe{ID: "stub-user", DisplayName: strPtr("Stub Listener")}, nil
}

// TopArtists implements biz.SpotifyAPI.
func (SpotifyStub) TopArtists(_ context.Context, _ string, limit int) ([]model.SpotifyArtist, error) {
	return stubArtists[:min(limit, len(stubArtists))], nil
}

// TopTracks implements biz.SpotifyAPI.
func (SpotifyStub) TopTracks(_ context.Context, _ string, limit int) ([]model.SpotifyTrack, error) {
	return stubTracks[:min(limit, len(stubTracks))], nil
}

// SearchTracks implements biz.SpotifyAPI.
func (SpotifyStub) SearchTracks(_ context.Context, _, query string, limit int) ([]model.SpotifyTrack, error) {
	q := strings.ToLower(query)
	var out []model.SpotifyTrack
	for _, t := range stubTracks {
		if strings.Contains(strings.ToLower(t.Title+" "+strings.Join(t.Artists, " ")), q) && len(out) < limit {
			out = append(out, t)
		}
	}
	return out, nil
}

// Track implements biz.SpotifyAPI.
func (SpotifyStub) Track(_ context.Context, _, id string) (*model.SpotifyTrack, error) {
	for _, t := range stubTracks {
		if t.ID == id {
			return &t, nil
		}
	}
	return nil, nil
}
