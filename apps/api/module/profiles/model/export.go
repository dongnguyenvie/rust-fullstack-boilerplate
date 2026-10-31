package model

import (
	"encoding/json"
	"time"
)

// Export is the member's profile part of the data export (ACC-141, NOL-67): the profile, prompts,
// connected accounts without their tokens and the discovery settings. Like ExportMatch in
// matches, these are the keys of a file (profile.json), not of an API schema.
type Export struct {
	Profile           *ExportProfile          `json:"profile"`
	Prompts           []ExportPrompt          `json:"prompts"`
	ConnectedAccounts []ExportConnected       `json:"connectedAccounts"`
	DiscoverySettings *ExportDiscoverySetting `json:"discoverySettings"`
}

// ExportProfile is the profile row.
type ExportProfile struct {
	Bio                *string    `json:"bio"`
	JobTitle           *string    `json:"jobTitle"`
	Company            *string    `json:"company"`
	School             *string    `json:"school"`
	HeightCm           *int       `json:"heightCm"`
	LookingFor         *string    `json:"lookingFor"`
	Interests          []string   `json:"interests"`
	Smoking            *string    `json:"smoking"`
	Drinking           *string    `json:"drinking"`
	Workout            *string    `json:"workout"`
	Pets               *string    `json:"pets"`
	Diet               *string    `json:"diet"`
	Zodiac             *string    `json:"zodiac"`
	Religion           *string    `json:"religion"`
	ShowGender         bool       `json:"showGender"`
	ShowRecentlyActive bool       `json:"showRecentlyActive"`
	HideAge            bool       `json:"hideAge"`
	HideDistance       bool       `json:"hideDistance"`
	Incognito          bool       `json:"incognito"`
	PausedAt           *time.Time `json:"pausedAt"`
	VerifiedAt         *time.Time `json:"verifiedAt"`
	CreatedAt          time.Time  `json:"createdAt"`
	UpdatedAt          time.Time  `json:"updatedAt"`
}

// ExportPrompt is one answered prompt.
type ExportPrompt struct {
	PromptKey string `json:"promptKey"`
	Answer    string `json:"answer"`
}

// ExportConnected is a connected account, never its tokens.
type ExportConnected struct {
	Provider    string          `json:"provider"`
	DisplayName *string         `json:"displayName"`
	TopArtists  json.RawMessage `json:"topArtists"`
	Anthem      json.RawMessage `json:"anthem"`
	CreatedAt   time.Time       `json:"createdAt"`
}

// ExportDiscoverySetting is the discovery settings row.
type ExportDiscoverySetting struct {
	MaxDistanceKm  int       `json:"maxDistanceKm"`
	AgeMin         int       `json:"ageMin"`
	AgeMax         int       `json:"ageMax"`
	WidenWhenEmpty bool      `json:"widenWhenEmpty"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}
