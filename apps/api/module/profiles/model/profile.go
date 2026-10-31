// Package model holds the profiles module's entities, errors, events, jobs and constants.
package model

import (
	"encoding/json"
	"time"

	"github.com/lib/pq"
)

// Profile is a row of `profiles`, keyed by the member (PRO-30..38, PRO-80, DIS-82..90). The
// lifestyle columns hold the enum strings; nil is "prefer not to say" (PRO-82).
type Profile struct {
	UserID             string         `gorm:"column:user_id;primaryKey"`
	Bio                *string        `gorm:"column:bio"`
	JobTitle           *string        `gorm:"column:job_title"`
	Company            *string        `gorm:"column:company"`
	School             *string        `gorm:"column:school"`
	HeightCm           *int           `gorm:"column:height_cm"`
	LookingFor         *string        `gorm:"column:looking_for"`
	Interests          pq.StringArray `gorm:"column:interests;type:text[]"`
	Smoking            *string        `gorm:"column:smoking"`
	Drinking           *string        `gorm:"column:drinking"`
	Workout            *string        `gorm:"column:workout"`
	Pets               *string        `gorm:"column:pets"`
	Diet               *string        `gorm:"column:diet"`
	Zodiac             *string        `gorm:"column:zodiac"`
	Religion           *string        `gorm:"column:religion"`
	ShowGender         bool           `gorm:"column:show_gender"`
	ShowRecentlyActive bool           `gorm:"column:show_recently_active"`
	HideAge            bool           `gorm:"column:hide_age"`
	HideDistance       bool           `gorm:"column:hide_distance"`
	Incognito          bool           `gorm:"column:incognito"`
	PausedAt           *time.Time     `gorm:"column:paused_at"`
	VerifiedAt         *time.Time     `gorm:"column:verified_at"`
	VerifiedPhotoIDs   pq.StringArray `gorm:"column:verified_photo_ids;type:text[]"`
	CreatedAt          time.Time      `gorm:"column:created_at"`
	UpdatedAt          time.Time      `gorm:"column:updated_at"`
}

// TableName is the table of Profile.
func (Profile) TableName() string { return "profiles" }

// NewProfile is a profile row with the column defaults.
func NewProfile(userID string, now time.Time) Profile {
	return Profile{
		UserID: userID, Interests: pq.StringArray{}, VerifiedPhotoIDs: pq.StringArray{},
		ShowGender: true, ShowRecentlyActive: true, CreatedAt: now, UpdatedAt: now,
	}
}

// ProfilePrompt is one answered prompt (PRO-140..142), in display order.
type ProfilePrompt struct {
	ID        string    `gorm:"column:id;primaryKey"`
	UserID    string    `gorm:"column:user_id"`
	PromptKey string    `gorm:"column:prompt_key"`
	Answer    string    `gorm:"column:answer"`
	Position  int       `gorm:"column:position"`
	CreatedAt time.Time `gorm:"column:created_at"`
	UpdatedAt time.Time `gorm:"column:updated_at"`
}

// TableName is the table of ProfilePrompt.
func (ProfilePrompt) TableName() string { return "profile_prompts" }

// DiscoveryPreference is a member's discovery settings (PRO-50..53).
type DiscoveryPreference struct {
	UserID         string    `gorm:"column:user_id;primaryKey"`
	MaxDistanceKm  int       `gorm:"column:max_distance_km"`
	AgeMin         int       `gorm:"column:age_min"`
	AgeMax         int       `gorm:"column:age_max"`
	WidenWhenEmpty bool      `gorm:"column:widen_when_empty"`
	CreatedAt      time.Time `gorm:"column:created_at"`
	UpdatedAt      time.Time `gorm:"column:updated_at"`
}

// TableName is the table of DiscoveryPreference.
func (DiscoveryPreference) TableName() string { return "discovery_preferences" }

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
