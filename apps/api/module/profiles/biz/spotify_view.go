package biz

import (
	"encoding/json"
	"net/url"
	"time"

	"api/module/profiles/model"
)

// SpotifyArtist is an artist as clients see it.
type SpotifyArtist struct {
	ID         string
	Name       string
	ImageURL   *string
	SpotifyURL string
}

// SpotifyTrack is a track as clients see it.
type SpotifyTrack struct {
	ID         string
	Title      string
	Artists    []string
	ImageURL   *string
	PreviewURL *string
	SpotifyURL string
}

// PublicSpotify is what other members see (PRO-161, PRO-165): the first 6 artists and the anthem.
type PublicSpotify struct {
	TopArtists []SpotifyArtist
	Anthem     *SpotifyTrack
}

// MySpotifyView is the member's own connection.
type MySpotifyView struct {
	DisplayName *string
	TopArtists  []SpotifyArtist
	Anthem      *SpotifyTrack
	ConnectedAt time.Time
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
