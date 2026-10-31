package biz

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/url"
	"strings"
	"time"

	"github.com/lib/pq"

	"api/common/apperror"
	"api/common/ids"
	"api/internal/enum"
	"api/module/profiles/model"
)

// SpotifyTokens are what a code exchange or a refresh returns. RefreshToken may be empty on a
// refresh: the stored one is kept then.
type SpotifyTokens struct {
	AccessToken  string
	RefreshToken string
	ExpiresAt    time.Time
	Scopes       []string
}

// SpotifyMe is the connected Spotify account.
type SpotifyMe struct {
	ID          string
	DisplayName *string
}

// ErrSpotifyRevoked is a refresh refused with invalid_grant: the member removed the app (PRO-163).
var ErrSpotifyRevoked = errors.New("spotify: grant revoked")

// SpotifyAPI is the Spotify Web API (Authorization Code with PKCE), or the dev stub when
// SPOTIFY_CLIENT_ID is empty (PRO-167). Tokens never leave the server.
type SpotifyAPI interface {
	AuthorizeURL(state, codeChallenge, redirectURI string) string
	ExchangeCode(ctx context.Context, code, codeVerifier, redirectURI string) (SpotifyTokens, error)
	Refresh(ctx context.Context, refreshToken string) (SpotifyTokens, error)
	Me(ctx context.Context, accessToken string) (SpotifyMe, error)
	TopArtists(ctx context.Context, accessToken string, limit int) ([]model.SpotifyArtist, error)
	TopTracks(ctx context.Context, accessToken string, limit int) ([]model.SpotifyTrack, error)
	SearchTracks(ctx context.Context, accessToken, query string, limit int) ([]model.SpotifyTrack, error)
	// Track is nil when the id is unknown.
	Track(ctx context.Context, accessToken, id string) (*model.SpotifyTrack, error)
}

// SpotifyArtist is an artist as clients see it.
type SpotifyArtist struct {
	ID         string  `json:"id"`
	Name       string  `json:"name"`
	ImageURL   *string `json:"imageUrl"`
	SpotifyURL string  `json:"spotifyUrl" doc:"Built by the server from the id (PRO-165)"`
}

// SpotifyTrack is a track as clients see it.
type SpotifyTrack struct {
	ID         string   `json:"id"`
	Title      string   `json:"title"`
	Artists    []string `json:"artists"`
	ImageURL   *string  `json:"imageUrl"`
	PreviewURL *string  `json:"previewUrl" doc:"30 s preview when Spotify gives one"`
	SpotifyURL string   `json:"spotifyUrl"`
}

// PublicSpotify is what other members see (PRO-161, PRO-165): the first 6 artists and the anthem.
type PublicSpotify struct {
	TopArtists []SpotifyArtist `json:"topArtists"`
	Anthem     *SpotifyTrack   `json:"anthem"`
}

// MySpotify is the member's own connection.
type MySpotify struct {
	DisplayName *string         `json:"displayName"`
	TopArtists  []SpotifyArtist `json:"topArtists"`
	Anthem      *SpotifyTrack   `json:"anthem"`
	ConnectedAt time.Time       `json:"connectedAt"`
}

type oauthState struct {
	UserID   string           `json:"userId"`
	Verifier string           `json:"verifier"`
	Client   enum.OAuthClient `json:"client"`
}

// Callback results handed back to the app (PRO-160).
const (
	spotifyConnected = "connected"
	spotifyDenied    = "denied"
	spotifyFailed    = "failed"
)

func randomB64(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// ConnectSpotify is PRO-160: the authorize URL to open in a browser; `state` carries the client so
// even a lost state can send the member back.
func (s *Service) ConnectSpotify(ctx context.Context, userID string, client enum.OAuthClient) (string, error) {
	if s.SpotifyRedirectURI == "" {
		return "", model.ErrSpotifyUnavailable
	}
	verifier := randomB64(32)
	state := string(client) + "." + randomB64(24)
	if err := s.oauth.Set(ctx, state, oauthState{UserID: userID, Verifier: verifier, Client: client}, model.SpotifyStateTTL); err != nil {
		return "", err
	}
	sum := sha256.Sum256([]byte(verifier))
	return s.Spotify.AuthorizeURL(state, base64.RawURLEncoding.EncodeToString(sum[:]), s.SpotifyRedirectURI), nil
}

// HandleSpotifyCallback stores the account and returns where to send the browser. Never fails.
func (s *Service) HandleSpotifyCallback(ctx context.Context, code, state, oauthErr string) string {
	client := enum.OAuthClientWeb
	if strings.HasPrefix(state, string(enum.OAuthClientMobile)+".") {
		client = enum.OAuthClientMobile
	}
	if state == "" {
		return s.returnURL(client, spotifyFailed)
	}
	saved, found, err := s.oauth.Get(ctx, state)
	_ = s.oauth.Delete(ctx, state)
	if err != nil || !found {
		return s.returnURL(client, spotifyFailed)
	}
	if oauthErr != "" || code == "" {
		if oauthErr == "access_denied" {
			return s.returnURL(saved.Client, spotifyDenied)
		}
		return s.returnURL(saved.Client, spotifyFailed)
	}
	if err := s.connect(ctx, saved, code); err != nil {
		s.Log.WarnContext(ctx, "profiles: spotify connect failed", "userId", saved.UserID, "err", err)
		return s.returnURL(saved.Client, spotifyFailed)
	}
	return s.returnURL(saved.Client, spotifyConnected)
}

func (s *Service) connect(ctx context.Context, saved oauthState, code string) error {
	tokens, err := s.Spotify.ExchangeCode(ctx, code, saved.Verifier, s.SpotifyRedirectURI)
	if err != nil {
		return err
	}
	me, err := s.Spotify.Me(ctx, tokens.AccessToken)
	if err != nil {
		return err
	}
	artists, err := s.Spotify.TopArtists(ctx, tokens.AccessToken, model.SpotifyTopArtistsStored)
	if err != nil {
		return err
	}
	access, err := s.Cipher.Encrypt(tokens.AccessToken)
	if err != nil {
		return err
	}
	var refresh *string
	if tokens.RefreshToken != "" {
		r, err := s.Cipher.Encrypt(tokens.RefreshToken)
		if err != nil {
			return err
		}
		refresh = &r
	}
	topArtists, err := json.Marshal(artists)
	if err != nil {
		return err
	}
	now := s.Clock.Now()
	return s.Store.StoreAccount(ctx, model.ConnectedAccount{
		ID: ids.New(), UserID: saved.UserID, Provider: model.ProviderSpotify, ExternalID: me.ID,
		DisplayName: me.DisplayName, AccessToken: access, RefreshToken: refresh, TokenExpiresAt: tokens.ExpiresAt,
		Scopes: pq.StringArray(tokens.Scopes), TopArtists: topArtists, RefreshedAt: now, CreatedAt: now, UpdatedAt: now,
	})
}

// MySpotify is the member's connection, or nil.
func (s *Service) MySpotify(ctx context.Context, userID string) (*MySpotify, error) {
	row, err := s.Store.Account(ctx, userID, model.ProviderSpotify)
	if err != nil || row == nil {
		return nil, err
	}
	return &MySpotify{
		DisplayName: row.DisplayName, TopArtists: toArtists(row.TopArtists, 0),
		Anthem: toAnthem(row.Anthem), ConnectedAt: row.CreatedAt,
	}, nil
}

// PublicSpotify is PRO-161 / PRO-165 by user id; members without Spotify are absent. One query.
func (s *Service) PublicSpotify(ctx context.Context, userIDs []string) (map[string]PublicSpotify, error) {
	out := map[string]PublicSpotify{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := s.Store.Accounts(ctx, userIDs, model.ProviderSpotify)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.UserID] = PublicSpotify{TopArtists: toArtists(r.TopArtists, model.SpotifyTopArtistsShown), Anthem: toAnthem(r.Anthem)}
	}
	return out, nil
}

// SpotifyTopTracks are the anthem candidates (PRO-162).
func (s *Service) SpotifyTopTracks(ctx context.Context, userID string) ([]SpotifyTrack, error) {
	token, err := s.accessToken(ctx, userID)
	if err != nil {
		return nil, err
	}
	tracks, err := s.Spotify.TopTracks(ctx, token, model.SpotifyTopTracks)
	if err != nil {
		return nil, s.unavailable(ctx, err)
	}
	return toTracks(tracks), nil
}

// SearchSpotifyTracks searches Spotify's catalog; a blank query finds nothing.
func (s *Service) SearchSpotifyTracks(ctx context.Context, userID, query string) ([]SpotifyTrack, error) {
	token, err := s.accessToken(ctx, userID)
	if err != nil {
		return nil, err
	}
	q := strings.TrimSpace(query)
	if q == "" {
		return []SpotifyTrack{}, nil
	}
	tracks, err := s.Spotify.SearchTracks(ctx, token, q, model.SpotifySearchLimit)
	if err != nil {
		return nil, s.unavailable(ctx, err)
	}
	return toTracks(tracks), nil
}

// SetSpotifyAnthem is PRO-162: the track is read from Spotify so only real ids are stored; nil
// or empty clears.
func (s *Service) SetSpotifyAnthem(ctx context.Context, userID string, trackID *string) (MySpotify, error) {
	token, err := s.accessToken(ctx, userID)
	if err != nil {
		return MySpotify{}, err
	}
	var anthem json.RawMessage
	if trackID != nil && *trackID != "" {
		track, err := s.Spotify.Track(ctx, token, *trackID)
		if err != nil {
			return MySpotify{}, s.unavailable(ctx, err)
		}
		if track == nil {
			return MySpotify{}, model.ErrNotFound.WithDetails(apperror.FieldError{Location: "trackId"})
		}
		if anthem, err = json.Marshal(track); err != nil {
			return MySpotify{}, err
		}
	}
	row, err := s.Store.Account(ctx, userID, model.ProviderSpotify)
	if err != nil {
		return MySpotify{}, err
	}
	if row == nil {
		return MySpotify{}, model.ErrSpotifyNotConnected
	}
	var value any
	if anthem != nil {
		value = anthem
	}
	if err := s.Store.UpdateAccount(ctx, row.ID, map[string]any{"anthem": value, "updated_at": s.Clock.Now()}); err != nil {
		return MySpotify{}, err
	}
	my, err := s.MySpotify(ctx, userID)
	if err != nil || my == nil {
		return MySpotify{}, errors.Join(err, model.ErrSpotifyNotConnected)
	}
	return *my, nil
}

// DisconnectSpotify is PRO-164: the row and every cached artist and track go at once. Idempotent.
func (s *Service) DisconnectSpotify(ctx context.Context, userID string) error {
	return s.Store.DeleteAccounts(ctx, userID, model.ProviderSpotify)
}

// RefreshStaleSpotify is PRO-163: one bounded batch re-reads the top artists of accounts not
// refreshed for 7 days.
func (s *Service) RefreshStaleSpotify(ctx context.Context) error {
	rows, err := s.Store.StaleAccounts(ctx, model.ProviderSpotify, s.Clock.Now().Add(-model.SpotifyRefreshAfter), model.SpotifyRefreshBatch)
	if err != nil {
		return err
	}
	for _, row := range rows {
		token, err := s.fresh(ctx, row)
		if err == nil && token != "" {
			var artists []model.SpotifyArtist
			if artists, err = s.Spotify.TopArtists(ctx, token, model.SpotifyTopArtistsStored); err == nil {
				var raw []byte
				if raw, err = json.Marshal(artists); err == nil {
					now := s.Clock.Now()
					err = s.Store.UpdateAccount(ctx, row.ID, map[string]any{"top_artists": json.RawMessage(raw), "refreshed_at": now, "updated_at": now})
				}
			}
		}
		if err != nil {
			s.Log.WarnContext(ctx, "profiles: spotify refresh failed", "userId", row.UserID, "err", err)
		}
	}
	return nil
}

func (s *Service) accessToken(ctx context.Context, userID string) (string, error) {
	row, err := s.Store.Account(ctx, userID, model.ProviderSpotify)
	if err != nil {
		return "", err
	}
	if row == nil {
		return "", model.ErrSpotifyNotConnected
	}
	token, err := s.fresh(ctx, *row)
	if err != nil {
		return "", s.unavailable(ctx, err)
	}
	if token == "" {
		return "", model.ErrSpotifyNotConnected
	}
	return token, nil
}

// fresh is PRO-163: the access token, refreshed when it is about to expire; a revoked grant
// disconnects the account and returns "".
func (s *Service) fresh(ctx context.Context, row model.ConnectedAccount) (string, error) {
	now := s.Clock.Now()
	if row.TokenExpiresAt.Add(-model.SpotifyTokenSkew).After(now) {
		return s.Cipher.Decrypt(row.AccessToken)
	}
	if row.RefreshToken == nil {
		return "", s.Store.DeleteAccount(ctx, row.ID)
	}
	refresh, err := s.Cipher.Decrypt(*row.RefreshToken)
	if err != nil {
		return "", err
	}
	tokens, err := s.Spotify.Refresh(ctx, refresh)
	if errors.Is(err, ErrSpotifyRevoked) {
		return "", s.Store.DeleteAccount(ctx, row.ID)
	}
	if err != nil {
		return "", err
	}
	access, err := s.Cipher.Encrypt(tokens.AccessToken)
	if err != nil {
		return "", err
	}
	cols := map[string]any{"access_token": access, "token_expires_at": tokens.ExpiresAt, "updated_at": now}
	if tokens.RefreshToken != "" {
		r, err := s.Cipher.Encrypt(tokens.RefreshToken)
		if err != nil {
			return "", err
		}
		cols["refresh_token"] = r
	}
	if err := s.Store.UpdateAccount(ctx, row.ID, cols); err != nil {
		return "", err
	}
	return tokens.AccessToken, nil
}

// unavailable turns a Spotify failure into SPOTIFY_UNAVAILABLE; client errors pass through.
func (s *Service) unavailable(ctx context.Context, err error) error {
	var ae *apperror.Error
	if errors.As(err, &ae) {
		return err
	}
	s.Log.WarnContext(ctx, "profiles: spotify call failed", "err", err)
	return model.ErrSpotifyUnavailable.Wrap(err)
}

func (s *Service) returnURL(client enum.OAuthClient, result string) string {
	if client == enum.OAuthClientMobile {
		return model.SpotifyMobileReturnURL + "?result=" + result
	}
	return strings.TrimRight(s.PublicWebURL, "/") + "/app/profile?spotify=" + result
}

func toArtists(raw json.RawMessage, limit int) []SpotifyArtist {
	var list []model.SpotifyArtist
	_ = json.Unmarshal(raw, &list)
	if limit > 0 && len(list) > limit {
		list = list[:limit]
	}
	out := make([]SpotifyArtist, 0, len(list))
	for _, a := range list {
		out = append(out, SpotifyArtist{
			ID: a.ID, Name: a.Name, ImageURL: a.ImageURL,
			SpotifyURL: "https://open.spotify.com/artist/" + url.PathEscape(a.ID),
		})
	}
	return out
}

func toTrack(t model.SpotifyTrack) SpotifyTrack {
	artists := t.Artists
	if artists == nil {
		artists = []string{}
	}
	return SpotifyTrack{
		ID: t.ID, Title: t.Title, Artists: artists, ImageURL: t.ImageURL, PreviewURL: t.PreviewURL,
		SpotifyURL: "https://open.spotify.com/track/" + url.PathEscape(t.ID),
	}
}

func toTracks(list []model.SpotifyTrack) []SpotifyTrack {
	out := make([]SpotifyTrack, 0, len(list))
	for _, t := range list {
		out = append(out, toTrack(t))
	}
	return out
}

func toAnthem(raw json.RawMessage) *SpotifyTrack {
	if len(raw) == 0 || string(raw) == "null" {
		return nil
	}
	var t model.SpotifyTrack
	if err := json.Unmarshal(raw, &t); err != nil || t.ID == "" {
		return nil
	}
	out := toTrack(t)
	return &out
}
