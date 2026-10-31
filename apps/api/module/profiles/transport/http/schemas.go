package http

import (
	"time"

	"api/internal/enum"
	"api/module/profiles/biz"
	"api/module/profiles/port"
)

// MyProfile is the signed-in member's own profile fields (PRO-30..37) and pause state (PRO-60).
type MyProfile struct {
	Bio        *string          `json:"bio"`
	JobTitle   *string          `json:"jobTitle"`
	Company    *string          `json:"company"`
	School     *string          `json:"school"`
	HeightCm   *int             `json:"heightCm"`
	LookingFor *enum.LookingFor `json:"lookingFor" enum:"LONG_TERM,SHORT_TERM,NEW_FRIENDS,NOT_SURE"`
	Interests  []string         `json:"interests" doc:"Keys of the interest catalog in @repo/core"`
	port.Lifestyle
	Prompts            []port.PromptAnswer `json:"prompts" doc:"In display order (PRO-142)"`
	ShowGender         bool                `json:"showGender"`
	ShowRecentlyActive bool                `json:"showRecentlyActive" doc:"DIS-82: show (and see) the recently-active dot"`
	HideAge            bool                `json:"hideAge" doc:"DIS-85: stored; applies only while canHideAgeDistance"`
	HideDistance       bool                `json:"hideDistance"`
	CanHideAgeDistance bool                `json:"canHideAgeDistance" doc:"The member holds HIDE_AGE_DISTANCE now"`
	Incognito          bool                `json:"incognito" doc:"DIS-90: stored; applies only while canGoIncognito"`
	CanGoIncognito     bool                `json:"canGoIncognito" doc:"The member holds INCOGNITO now"`
	Paused             bool                `json:"paused"`
	PausedAt           *time.Time          `json:"pausedAt"`
}

// MyProfileOutput is the body of the own-profile operations.
type MyProfileOutput struct {
	Profile MyProfile `json:"profile"`
}

func myProfileOutputOf(v biz.MyProfileView) MyProfileOutput {
	return MyProfileOutput{Profile: MyProfile{
		Bio: v.Bio, JobTitle: v.JobTitle, Company: v.Company, School: v.School, HeightCm: v.HeightCm,
		LookingFor: v.LookingFor, Interests: v.Interests, Lifestyle: port.LifestyleOf(v.Lifestyle),
		Prompts: port.PromptAnswersOf(v.Prompts), ShowGender: v.ShowGender, ShowRecentlyActive: v.ShowRecentlyActive,
		HideAge: v.HideAge, HideDistance: v.HideDistance, CanHideAgeDistance: v.CanHideAgeDistance,
		Incognito: v.Incognito, CanGoIncognito: v.CanGoIncognito, Paused: v.Paused, PausedAt: v.PausedAt,
	}}
}

// DiscoverySettings is PRO-50..53; ShowGenders is the member's interestedIn (PRO-52).
type DiscoverySettings struct {
	MaxDistanceKm  int           `json:"maxDistanceKm"`
	AgeMin         int           `json:"ageMin"`
	AgeMax         int           `json:"ageMax" doc:"80 means 80 and over"`
	ShowGenders    []enum.Gender `json:"showGenders" enum:"WOMAN,MAN,NONBINARY"`
	WidenWhenEmpty bool          `json:"widenWhenEmpty"`
}

// DiscoverySettingsOutput is the body of the discovery settings operations.
type DiscoverySettingsOutput struct {
	Settings DiscoverySettings `json:"settings"`
}

func discoverySettingsOutputOf(v biz.DiscoverySettingsView) DiscoverySettingsOutput {
	return DiscoverySettingsOutput{Settings: DiscoverySettings{
		MaxDistanceKm: v.MaxDistanceKm, AgeMin: v.AgeMin, AgeMax: v.AgeMax,
		ShowGenders: v.ShowGenders, WidenWhenEmpty: v.WidenWhenEmpty,
	}}
}

// MySpotify is the member's own Spotify connection.
type MySpotify struct {
	DisplayName *string              `json:"displayName"`
	TopArtists  []port.SpotifyArtist `json:"topArtists"`
	Anthem      *port.SpotifyTrack   `json:"anthem"`
	ConnectedAt time.Time            `json:"connectedAt"`
}

func mySpotifyOf(v biz.MySpotifyView) MySpotify {
	out := MySpotify{DisplayName: v.DisplayName, TopArtists: port.SpotifyArtistsOf(v.TopArtists), ConnectedAt: v.ConnectedAt}
	if v.Anthem != nil {
		t := port.SpotifyTrackOf(*v.Anthem)
		out.Anthem = &t
	}
	return out
}

// SpotifyTracksOutput is the body of spotifyTopTracks and searchSpotifyTracks.
type SpotifyTracksOutput struct {
	Tracks []port.SpotifyTrack `json:"tracks"`
}
