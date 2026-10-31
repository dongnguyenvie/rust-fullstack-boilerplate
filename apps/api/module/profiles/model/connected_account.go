package model

import (
	"encoding/json"
	"time"

	"github.com/lib/pq"
)

// ConnectedAccount is a member's Spotify connection (PRO-160..167). Tokens are encrypted at rest;
// TopArtists and Anthem are JSON (SpotifyArtist list, SpotifyTrack).
type ConnectedAccount struct {
	ID             string          `gorm:"column:id;primaryKey"`
	UserID         string          `gorm:"column:user_id"`
	Provider       string          `gorm:"column:provider"`
	ExternalID     string          `gorm:"column:external_id"`
	DisplayName    *string         `gorm:"column:display_name"`
	AccessToken    string          `gorm:"column:access_token"`
	RefreshToken   *string         `gorm:"column:refresh_token"`
	TokenExpiresAt time.Time       `gorm:"column:token_expires_at"`
	Scopes         pq.StringArray  `gorm:"column:scopes;type:text[]"`
	TopArtists     json.RawMessage `gorm:"column:top_artists;type:jsonb"`
	Anthem         json.RawMessage `gorm:"column:anthem;type:jsonb"`
	RefreshedAt    time.Time       `gorm:"column:refreshed_at"`
	CreatedAt      time.Time       `gorm:"column:created_at"`
	UpdatedAt      time.Time       `gorm:"column:updated_at"`
}

// TableName is the table of ConnectedAccount.
func (ConnectedAccount) TableName() string { return "connected_accounts" }

// ProviderSpotify is the only connected-account provider (PRO-170).
const ProviderSpotify = "SPOTIFY"

// SpotifyArtist is one stored top artist.
type SpotifyArtist struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	ImageURL *string `json:"imageUrl"`
}

// SpotifyTrack is a track as stored (the anthem) and as the Spotify client returns it.
type SpotifyTrack struct {
	ID         string   `json:"id"`
	Title      string   `json:"title"`
	Artists    []string `json:"artists"`
	ImageURL   *string  `json:"imageUrl"`
	PreviewURL *string  `json:"previewUrl"`
}
