// Package biz holds the profiles use cases, one file each: the member's own profile (PRO-30..38,
// PRO-80..83, PRO-140..142), pause (PRO-60..63), discovery settings (PRO-50..55), the public
// profile others see (P3, PRO-11, PRO-25), Spotify (PRO-160..167) and the profile side of the
// account lifecycle.
package biz

import (
	"log/slog"

	"api/common/clock"
	"api/component/cache"
	"api/component/crypto"
)

// Store is the profiles storage: every use case's store (storage.Store implements it).
type Store interface {
	MyProfileStore
	UpdateProfileStore
	PauseProfileStore
	ResumeProfileStore
	MyDiscoverySettingsStore
	UpdateDiscoverySettingsStore
	PublicProfilesStore
	AdminProfileStore
	ChatsReadsStore
	ProfileTextStore
	OnOnboardedStore
	OnPurgedStore
	PublicSpotifyStore
	MySpotifyStore
	SpotifyCallbackStore
	SpotifyTopTracksStore
	SearchSpotifyTracksStore
	SetSpotifyAnthemStore
	DisconnectSpotifyStore
	RefreshStaleSpotifyStore
	ExportStore
	DiscoveryReadStore
	ModerationReadsStore
	// gen:store
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock  clock.Clock
	Log    *slog.Logger
	Cache  cache.Cache
	Cipher crypto.Cipher
	// Spotify is the Web API client, or the dev stub when SPOTIFY_CLIENT_ID is empty (PRO-167).
	Spotify SpotifyAPI
	// SpotifyRedirectURI is SPOTIFY_REDIRECT_URI; PublicWebURL is where the web app lives.
	SpotifyRedirectURI string
	PublicWebURL       string

	Members      Members
	Passports    Passports
	Blocks       Blocks
	Entitlements Entitlements
	Photos       Photos
}
