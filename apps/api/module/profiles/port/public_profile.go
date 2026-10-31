package port

import (
	"api/internal/enum"
	photosport "api/module/photos/port"
	"api/module/profiles/biz"
)

// PublicProfile is what another member may see of a member (P3, PRO-11, PRO-25): never the
// birthday, coordinates, email or account status. Other modules put it on their operations.
type PublicProfile struct {
	UserID        string             `json:"userId" format:"uuid"`
	FirstName     *string            `json:"firstName"`
	Age           *int               `json:"age" doc:"Null when the member hides it (DIS-86)"`
	DistanceKm    *int               `json:"distanceKm" doc:"Whole km from the viewer, rounded up, minimum 1; null without both locations, when hidden (DIS-86) or passporting (DIS-114)"`
	PassportPlace *PassportPlace     `json:"passportPlace" doc:"DIS-114: the city the member swipes from with Passport, shown instead of a distance"`
	Photos        []photosport.Photo `json:"photos" doc:"Approved photos only, in position order"`
	Bio           *string            `json:"bio"`
	Interests     []string           `json:"interests"`
	JobTitle      *string            `json:"jobTitle"`
	Company       *string            `json:"company"`
	School        *string            `json:"school"`
	HeightCm      *int               `json:"heightCm"`
	LookingFor    *enum.LookingFor   `json:"lookingFor" enum:"LONG_TERM,SHORT_TERM,NEW_FRIENDS,NOT_SURE"`
	Lifestyle
	Prompts        []PromptAnswer           `json:"prompts" doc:"In display order, shown between photos (PRO-142, PRO-143)"`
	Video          *photosport.ProfileVideo `json:"video" doc:"The approved video only (PRO-153)"`
	Spotify        *PublicSpotify           `json:"spotify" doc:"Top artists and anthem when Spotify is connected (PRO-165)"`
	Gender         *enum.Gender             `json:"gender" enum:"WOMAN,MAN,NONBINARY" doc:"Only when the member shows it (PRO-5)"`
	RecentlyActive bool                     `json:"recentlyActive" doc:"DIS-81: active within 24 h and both sides show activity"`
	Verified       bool                     `json:"verified" doc:"PRO-130..132: the Verified badge is valid right now"`
}

// PassportPlace is a Passport city as other members see it (DIS-114).
type PassportPlace struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	CountryCode string `json:"countryCode"`
	CountryName string `json:"countryName"`
}

// PromptAnswer is one answered prompt; the question text comes from PROFILE_PROMPTS in core.
type PromptAnswer struct {
	Key    string `json:"key"`
	Answer string `json:"answer"`
}

// Lifestyle is PRO-80; nil is "prefer not to say".
type Lifestyle struct {
	Smoking  *enum.Smoking  `json:"smoking" enum:"NEVER,SOCIALLY,REGULARLY,TRYING_TO_QUIT"`
	Drinking *enum.Drinking `json:"drinking" enum:"NEVER,SOBER,SOCIALLY,REGULARLY"`
	Workout  *enum.Workout  `json:"workout" enum:"NEVER,SOMETIMES,OFTEN,EVERY_DAY"`
	Pets     *enum.Pets     `json:"pets" enum:"DOG,CAT,DOG_AND_CAT,OTHER,NONE,WANT_ONE,ALLERGIC"`
	Diet     *enum.Diet     `json:"diet" enum:"OMNIVORE,VEGETARIAN,VEGAN,PESCATARIAN,HALAL,KOSHER,OTHER"`
	Zodiac   *enum.Zodiac   `json:"zodiac" enum:"ARIES,TAURUS,GEMINI,CANCER,LEO,VIRGO,LIBRA,SCORPIO,SAGITTARIUS,CAPRICORN,AQUARIUS,PISCES"`
	Religion *enum.Religion `json:"religion" enum:"AGNOSTIC,ATHEIST,BUDDHIST,CATHOLIC,CHRISTIAN,HINDU,MUSLIM,JEWISH,CAO_DAI,HOA_HAO,SPIRITUAL,OTHER"`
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

// PublicProfileOf is the wire shape of a public profile.
func PublicProfileOf(p biz.PublicProfile) PublicProfile {
	out := PublicProfile{
		UserID: p.UserID, FirstName: p.FirstName, Age: p.Age, DistanceKm: p.DistanceKm, Photos: p.Photos,
		Bio: p.Bio, Interests: p.Interests, JobTitle: p.JobTitle, Company: p.Company, School: p.School,
		HeightCm: p.HeightCm, LookingFor: p.LookingFor, Lifestyle: LifestyleOf(p.Lifestyle),
		Prompts: PromptAnswersOf(p.Prompts), Video: p.Video, Gender: p.Gender,
		RecentlyActive: p.RecentlyActive, Verified: p.Verified,
	}
	if p.PassportPlace != nil {
		out.PassportPlace = &PassportPlace{
			ID: p.PassportPlace.ID, Name: p.PassportPlace.Name,
			CountryCode: p.PassportPlace.CountryCode, CountryName: p.PassportPlace.CountryName,
		}
	}
	if p.Spotify != nil {
		s := PublicSpotifyOf(*p.Spotify)
		out.Spotify = &s
	}
	return out
}

// LifestyleOf is the wire shape of the lifestyle fields.
func LifestyleOf(l biz.Lifestyle) Lifestyle {
	return Lifestyle{Smoking: l.Smoking, Drinking: l.Drinking, Workout: l.Workout, Pets: l.Pets, Diet: l.Diet, Zodiac: l.Zodiac, Religion: l.Religion}
}

// PromptAnswersOf is the wire shape of the answered prompts.
func PromptAnswersOf(list []biz.PromptAnswer) []PromptAnswer {
	out := make([]PromptAnswer, len(list))
	for i, a := range list {
		out[i] = PromptAnswer{Key: a.Key, Answer: a.Answer}
	}
	return out
}

// PublicSpotifyOf is the wire shape of the public Spotify block.
func PublicSpotifyOf(s biz.PublicSpotify) PublicSpotify {
	out := PublicSpotify{TopArtists: SpotifyArtistsOf(s.TopArtists)}
	if s.Anthem != nil {
		t := SpotifyTrackOf(*s.Anthem)
		out.Anthem = &t
	}
	return out
}

// SpotifyArtistsOf is the wire shape of artists.
func SpotifyArtistsOf(list []biz.SpotifyArtist) []SpotifyArtist {
	out := make([]SpotifyArtist, len(list))
	for i, a := range list {
		out[i] = SpotifyArtist{ID: a.ID, Name: a.Name, ImageURL: a.ImageURL, SpotifyURL: a.SpotifyURL}
	}
	return out
}

// SpotifyTrackOf is the wire shape of a track.
func SpotifyTrackOf(t biz.SpotifyTrack) SpotifyTrack {
	return SpotifyTrack{ID: t.ID, Title: t.Title, Artists: t.Artists, ImageURL: t.ImageURL, PreviewURL: t.PreviewURL, SpotifyURL: t.SpotifyURL}
}

// SpotifyTracksOf is the wire shape of tracks.
func SpotifyTracksOf(list []biz.SpotifyTrack) []SpotifyTrack {
	out := make([]SpotifyTrack, len(list))
	for i, t := range list {
		out[i] = SpotifyTrackOf(t)
	}
	return out
}
