// Package spotify is the Spotify Web API of the profiles module behind biz.SpotifyAPI (PRO-160..167):
// the Authorization Code with PKCE client, and the stub for dev without a client id (ENG-350).
package spotify

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"api/module/profiles/biz"
	"api/module/profiles/model"
)

const (
	spotifyAccounts = "https://accounts.spotify.com"
	spotifyAPI      = "https://api.spotify.com/v1"
	spotifyTimeout  = 5 * time.Second
)

// Web is the Spotify Web API, Authorization Code with PKCE (PRO-160): a public client, or
// a confidential one (Basic auth) when a client secret is set. Fixed provider endpoints (ENG-568).
type Web struct {
	clientID, clientSecret string
	http                   *http.Client
}

// NewWeb returns the client.
func NewWeb(clientID, clientSecret string) *Web {
	return &Web{clientID: clientID, clientSecret: clientSecret, http: &http.Client{Timeout: spotifyTimeout}}
}

var _ biz.SpotifyAPI = (*Web)(nil)

type statusError struct{ status int }

// Error implements biz.SpotifyAPI.
func (e statusError) Error() string {
	return "spotify request failed with HTTP " + strconv.Itoa(e.status)
}

// AuthorizeURL implements biz.SpotifyAPI.
func (w *Web) AuthorizeURL(state, codeChallenge, redirectURI string) string {
	q := url.Values{
		"response_type": {"code"}, "client_id": {w.clientID}, "scope": {strings.Join(model.SpotifyScopes, " ")},
		"redirect_uri": {redirectURI}, "state": {state}, "code_challenge_method": {"S256"}, "code_challenge": {codeChallenge},
	}
	return spotifyAccounts + "/authorize?" + q.Encode()
}

// ExchangeCode implements biz.SpotifyAPI.
func (w *Web) ExchangeCode(ctx context.Context, code, codeVerifier, redirectURI string) (biz.SpotifyTokens, error) {
	return w.token(ctx, url.Values{
		"grant_type": {"authorization_code"}, "code": {code}, "redirect_uri": {redirectURI}, "code_verifier": {codeVerifier},
	})
}

// Refresh implements biz.SpotifyAPI.
func (w *Web) Refresh(ctx context.Context, refreshToken string) (biz.SpotifyTokens, error) {
	return w.token(ctx, url.Values{"grant_type": {"refresh_token"}, "refresh_token": {refreshToken}})
}

// Me implements biz.SpotifyAPI.
func (w *Web) Me(ctx context.Context, accessToken string) (biz.SpotifyMe, error) {
	var body struct {
		ID          string  `json:"id"`
		DisplayName *string `json:"display_name"`
	}
	if err := w.get(ctx, accessToken, "/me", &body); err != nil {
		return biz.SpotifyMe{}, err
	}
	return biz.SpotifyMe{ID: body.ID, DisplayName: body.DisplayName}, nil
}

type apiImage struct {
	URL   string `json:"url"`
	Width *int   `json:"width"`
}

type apiTrack struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Artists []struct {
		Name string `json:"name"`
	} `json:"artists"`
	Album struct {
		Images []apiImage `json:"images"`
	} `json:"album"`
	PreviewURL *string `json:"preview_url"`
}

// pickImage is the smallest image at least 160 px wide, else the largest.
func pickImage(images []apiImage) *string {
	if len(images) == 0 {
		return nil
	}
	width := func(i apiImage) int {
		if i.Width == nil {
			return 0
		}
		return *i.Width
	}
	sorted := slices.Clone(images)
	slices.SortFunc(sorted, func(a, b apiImage) int { return width(a) - width(b) })
	for _, i := range sorted {
		if width(i) >= 160 {
			return &i.URL
		}
	}
	return &sorted[len(sorted)-1].URL
}

func toTrack(t apiTrack) model.SpotifyTrack {
	artists := make([]string, 0, len(t.Artists))
	for _, a := range t.Artists {
		artists = append(artists, a.Name)
	}
	return model.SpotifyTrack{ID: t.ID, Title: t.Name, Artists: artists, ImageURL: pickImage(t.Album.Images), PreviewURL: t.PreviewURL}
}

// TopArtists implements biz.SpotifyAPI.
func (w *Web) TopArtists(ctx context.Context, accessToken string, limit int) ([]model.SpotifyArtist, error) {
	var body struct {
		Items []struct {
			ID     string     `json:"id"`
			Name   string     `json:"name"`
			Images []apiImage `json:"images"`
		} `json:"items"`
	}
	if err := w.get(ctx, accessToken, "/me/top/artists?time_range=medium_term&limit="+strconv.Itoa(limit), &body); err != nil {
		return nil, err
	}
	out := make([]model.SpotifyArtist, 0, len(body.Items))
	for _, a := range body.Items {
		out = append(out, model.SpotifyArtist{ID: a.ID, Name: a.Name, ImageURL: pickImage(a.Images)})
	}
	return out, nil
}

// TopTracks implements biz.SpotifyAPI.
func (w *Web) TopTracks(ctx context.Context, accessToken string, limit int) ([]model.SpotifyTrack, error) {
	var body struct {
		Items []apiTrack `json:"items"`
	}
	if err := w.get(ctx, accessToken, "/me/top/tracks?time_range=medium_term&limit="+strconv.Itoa(limit), &body); err != nil {
		return nil, err
	}
	out := make([]model.SpotifyTrack, 0, len(body.Items))
	for _, t := range body.Items {
		out = append(out, toTrack(t))
	}
	return out, nil
}

// SearchTracks implements biz.SpotifyAPI.
func (w *Web) SearchTracks(ctx context.Context, accessToken, query string, limit int) ([]model.SpotifyTrack, error) {
	var body struct {
		Tracks struct {
			Items []apiTrack `json:"items"`
		} `json:"tracks"`
	}
	q := url.Values{"q": {query}, "type": {"track"}, "limit": {strconv.Itoa(limit)}}
	if err := w.get(ctx, accessToken, "/search?"+q.Encode(), &body); err != nil {
		return nil, err
	}
	out := make([]model.SpotifyTrack, 0, len(body.Tracks.Items))
	for _, t := range body.Tracks.Items {
		out = append(out, toTrack(t))
	}
	return out, nil
}

// Track implements biz.SpotifyAPI.
func (w *Web) Track(ctx context.Context, accessToken, id string) (*model.SpotifyTrack, error) {
	var body apiTrack
	err := w.get(ctx, accessToken, "/tracks/"+url.PathEscape(id), &body)
	var se statusError
	if errors.As(err, &se) && (se.status == http.StatusNotFound || se.status == http.StatusBadRequest) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	t := toTrack(body)
	return &t, nil
}

func (w *Web) token(ctx context.Context, form url.Values) (biz.SpotifyTokens, error) {
	form.Set("client_id", w.clientID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, spotifyAccounts+"/api/token", strings.NewReader(form.Encode()))
	if err != nil {
		return biz.SpotifyTokens{}, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	if w.clientSecret != "" {
		req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte(w.clientID+":"+w.clientSecret)))
	}
	res, err := w.http.Do(req)
	if err != nil {
		return biz.SpotifyTokens{}, err
	}
	defer func() { _ = res.Body.Close() }()
	var body struct {
		AccessToken  string `json:"access_token"`
		RefreshToken string `json:"refresh_token"`
		ExpiresIn    int    `json:"expires_in"`
		Scope        string `json:"scope"`
		Error        string `json:"error"`
	}
	_ = json.NewDecoder(res.Body).Decode(&body)
	if res.StatusCode != http.StatusOK {
		if body.Error == "invalid_grant" && form.Get("grant_type") == "refresh_token" {
			return biz.SpotifyTokens{}, biz.ErrSpotifyRevoked
		}
		return biz.SpotifyTokens{}, fmt.Errorf("spotify token request failed with HTTP %d %s", res.StatusCode, body.Error)
	}
	scopes := model.SpotifyScopes
	if body.Scope != "" {
		scopes = strings.Fields(body.Scope)
	}
	return biz.SpotifyTokens{
		AccessToken: body.AccessToken, RefreshToken: body.RefreshToken,
		ExpiresAt: time.Now().Add(time.Duration(body.ExpiresIn) * time.Second), Scopes: scopes,
	}, nil
}

func (w *Web) get(ctx context.Context, accessToken, path string, dst any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, spotifyAPI+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)
	res, err := w.http.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode != http.StatusOK {
		return statusError{status: res.StatusCode}
	}
	return json.NewDecoder(res.Body).Decode(dst)
}
