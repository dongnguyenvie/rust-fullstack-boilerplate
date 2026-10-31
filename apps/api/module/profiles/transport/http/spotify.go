package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/internal/enum"
	"api/module/profiles/biz"
)

// MyConnectedAccountsOutput is the body of myConnectedAccounts (Spotify only, PRO-170).
type MyConnectedAccountsOutput struct {
	Spotify *biz.MySpotify `json:"spotify"`
}

// ConnectSpotifyInput names the app the callback sends the member back to.
type ConnectSpotifyInput struct {
	Client enum.OAuthClient `json:"client" enum:"MOBILE,WEB"`
}

// ConnectSpotifyOutput is the authorize URL to open in a browser.
type ConnectSpotifyOutput struct {
	URL string `json:"url"`
}

// SpotifyTracksOutput is the body of spotifyTopTracks and searchSpotifyTracks.
type SpotifyTracksOutput struct {
	Tracks []biz.SpotifyTrack `json:"tracks"`
}

// SetSpotifyAnthemInput picks the anthem; null clears it.
type SetSpotifyAnthemInput struct {
	TrackID *string `json:"trackId,omitempty" nullable:"true" maxLength:"64"`
}

// DisconnectSpotifyOutput is the body of disconnectSpotify.
type DisconnectSpotifyOutput struct {
	OK bool `json:"ok"`
}

// SpotifyOutput is the body of setSpotifyAnthem.
type SpotifyOutput struct {
	Spotify biz.MySpotify `json:"spotify"`
}

type searchTracksQuery struct {
	Query string `query:"query" minLength:"1" maxLength:"100" required:"true"`
}

func (h *Handler) registerSpotify(api huma.API) {
	huma.Register(api, h.op(api, "myConnectedAccounts", get, "/connected-accounts", "The member's connected accounts (Spotify, PRO-160..166)"),
		func(ctx context.Context, _ *struct{}) (*output[MyConnectedAccountsOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			s, err := h.Svc.MySpotify(ctx, userID)
			return wrap(MyConnectedAccountsOutput{Spotify: s}, err)
		})

	huma.Register(api, h.op(api, "connectSpotify", post, "/connected-accounts/spotify", "Authorize URL to open in a browser; the API's callback finishes the connection (PRO-160)"),
		func(ctx context.Context, in *struct{ Body ConnectSpotifyInput }) (*output[ConnectSpotifyOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			u, err := h.Svc.ConnectSpotify(ctx, userID, in.Body.Client)
			return wrap(ConnectSpotifyOutput{URL: u}, err)
		})

	huma.Register(api, h.op(api, "disconnectSpotify", del, "/connected-accounts/spotify", "Removes the connection and everything cached from it (PRO-164)"),
		func(ctx context.Context, _ *struct{}) (*output[DisconnectSpotifyOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(DisconnectSpotifyOutput{OK: true}, h.Svc.DisconnectSpotify(ctx, userID))
		})

	huma.Register(api, h.op(api, "spotifyTopTracks", get, "/connected-accounts/spotify/top-tracks", "Anthem candidates (PRO-162)"),
		func(ctx context.Context, _ *struct{}) (*output[SpotifyTracksOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			t, err := h.Svc.SpotifyTopTracks(ctx, userID)
			return wrap(SpotifyTracksOutput{Tracks: t}, err)
		})

	huma.Register(api, h.op(api, "searchSpotifyTracks", get, "/connected-accounts/spotify/tracks", "Searches Spotify tracks for the anthem"),
		func(ctx context.Context, in *searchTracksQuery) (*output[SpotifyTracksOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			t, err := h.Svc.SearchSpotifyTracks(ctx, userID, in.Query)
			return wrap(SpotifyTracksOutput{Tracks: t}, err)
		})

	huma.Register(api, h.op(api, "setSpotifyAnthem", put, "/connected-accounts/spotify/anthem", "Sets or clears the anthem (PRO-162)"),
		func(ctx context.Context, in *struct{ Body SetSpotifyAnthemInput }) (*output[SpotifyOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			s, err := h.Svc.SetSpotifyAnthem(ctx, userID, in.Body.TrackID)
			return wrap(SpotifyOutput{Spotify: s}, err)
		})
}

// RegisterGin mounts Spotify's OAuth redirect target, /v1/oauth/spotify/callback
// (SPOTIFY_REDIRECT_URI, PRO-160). No member auth: `state` identifies the member.
func (h *Handler) RegisterGin(r gin.IRouter) {
	r.GET("/oauth/spotify/callback", func(c *gin.Context) {
		c.Redirect(nethttp.StatusFound, h.Svc.HandleSpotifyCallback(c.Request.Context(), c.Query("code"), c.Query("state"), c.Query("error")))
	})
}
