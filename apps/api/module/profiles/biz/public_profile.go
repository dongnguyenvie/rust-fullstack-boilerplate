package biz

import (
	"context"
	"math"
	"slices"

	"api/internal/enum"
	"api/module/photos/port"
	"api/module/profiles/model"
)

// PublicProfile is what another member may see (P3, PRO-11, PRO-25): never the birthday,
// coordinates, email or account status.
type PublicProfile struct {
	UserID        string           `json:"userId" format:"uuid"`
	FirstName     *string          `json:"firstName"`
	Age           *int             `json:"age" doc:"Null when the member hides it (DIS-86)"`
	DistanceKm    *int             `json:"distanceKm" doc:"Whole km from the viewer, rounded up, minimum 1; null without both locations, when hidden (DIS-86) or passporting (DIS-114)"`
	PassportPlace *PassportPlace   `json:"passportPlace" doc:"DIS-114: the city the member swipes from with Passport, shown instead of a distance"`
	Photos        []port.Photo     `json:"photos" doc:"Approved photos only, in position order"`
	Bio           *string          `json:"bio"`
	Interests     []string         `json:"interests"`
	JobTitle      *string          `json:"jobTitle"`
	Company       *string          `json:"company"`
	School        *string          `json:"school"`
	HeightCm      *int             `json:"heightCm"`
	LookingFor    *enum.LookingFor `json:"lookingFor" enum:"LONG_TERM,SHORT_TERM,NEW_FRIENDS,NOT_SURE"`
	Lifestyle
	Prompts        []PromptAnswer     `json:"prompts" doc:"In display order, shown between photos (PRO-142, PRO-143)"`
	Video          *port.ProfileVideo `json:"video" doc:"The approved video only (PRO-153)"`
	Spotify        *PublicSpotify     `json:"spotify" doc:"Top artists and anthem when Spotify is connected (PRO-165)"`
	Gender         *enum.Gender       `json:"gender" enum:"WOMAN,MAN,NONBINARY" doc:"Only when the member shows it (PRO-5)"`
	RecentlyActive bool               `json:"recentlyActive" doc:"DIS-81: active within 24 h and both sides show activity"`
	Verified       bool               `json:"verified" doc:"PRO-130..132: the Verified badge is valid right now"`
}

// PublicProfile is the public view of one member; NOT_FOUND when hidden from this viewer (P3.4).
func (s *Service) PublicProfile(ctx context.Context, viewerID, userID string) (PublicProfile, error) {
	profiles, err := s.PublicProfiles(ctx, viewerID, []string{userID})
	if err != nil {
		return PublicProfile{}, err
	}
	p, ok := profiles[userID]
	if !ok {
		return PublicProfile{}, model.ErrNotFound
	}
	return p, nil
}

// PublicProfiles is the batch view for discovery, matches and chats: a fixed number of queries
// whatever the number of ids. Members who are not visible (not active / paused / hidden, or a
// blocked pair with the viewer, P2.1) are absent.
func (s *Service) PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]PublicProfile, error) {
	result := map[string]PublicProfile{}
	var ids, others []string
	for _, id := range userIDs {
		if !slices.Contains(ids, id) {
			ids = append(ids, id)
			if id != viewerID {
				others = append(others, id)
			}
		}
	}
	if len(ids) == 0 {
		return result, nil
	}
	viewer, err := s.Members.Viewer(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	users, err := s.Members.Visible(ctx, ids)
	if err != nil {
		return nil, err
	}
	blocked, err := s.Blocks.BlockedAmong(ctx, viewerID, others)
	if err != nil {
		return nil, err
	}
	var visible []PublicMember
	var visibleIDs []string
	for _, u := range users {
		if !blocked[u.ID] {
			visible = append(visible, u)
			visibleIDs = append(visibleIDs, u.ID)
		}
	}
	if len(visible) == 0 {
		return result, nil
	}

	profileRows, err := s.Store.Profiles(ctx, append(slices.Clone(visibleIDs), viewerID))
	if err != nil {
		return nil, err
	}
	photos, err := s.Photos.VisiblePhotos(ctx, visibleIDs)
	if err != nil {
		return nil, err
	}
	passports, err := s.Passports.Applied(ctx, append(slices.Clone(visibleIDs), viewerID), viewer.Locale)
	if err != nil {
		return nil, err
	}
	promptRows, err := s.Store.Prompts(ctx, visibleIDs)
	if err != nil {
		return nil, err
	}
	videos, err := s.Photos.VisibleVideos(ctx, visibleIDs)
	if err != nil {
		return nil, err
	}
	spotify, err := s.PublicSpotify(ctx, visibleIDs)
	if err != nil {
		return nil, err
	}

	prompts := map[string][]model.ProfilePrompt{}
	for _, r := range promptRows {
		prompts[r.UserID] = append(prompts[r.UserID], r)
	}
	profiles := map[string]*model.Profile{}
	for i := range profileRows {
		profiles[profileRows[i].UserID] = &profileRows[i]
	}
	// DIS-113: a passporting viewer measures from the passport city.
	fromLat, fromLng := viewer.Lat, viewer.Lng
	if p, ok := passports[viewerID]; ok {
		fromLat, fromLng = &p.Lat, &p.Lng
	}
	now := s.Clock.Now()
	// DIS-82: reciprocal opt-out; a viewer who hides their dot sees nobody's.
	viewerShowsActivity := true
	if vp := profiles[viewerID]; vp != nil {
		viewerShowsActivity = vp.ShowRecentlyActive
	}
	activeSince := now.Add(-model.RecentlyActiveWindow)
	hiding, err := s.hidingAgeDistance(ctx, visibleIDs, profiles)
	if err != nil {
		return nil, err
	}

	for _, u := range visible {
		profile := profiles[u.ID]
		if profile == nil {
			p := model.NewProfile(u.ID, now)
			profile = &p
		}
		hides := hiding[u.ID]
		away, passporting := passports[u.ID]
		out := PublicProfile{
			UserID: u.ID, FirstName: u.FirstName, Photos: photos[u.ID], Bio: profile.Bio,
			Interests: nonNil(profile.Interests), JobTitle: profile.JobTitle, Company: profile.Company,
			School: profile.School, HeightCm: profile.HeightCm,
			LookingFor: enumPtr[enum.LookingFor](profile.LookingFor), Lifestyle: toLifestyle(profile),
			Prompts: toPrompts(prompts[u.ID]),
			RecentlyActive: viewerShowsActivity && profile.ShowRecentlyActive &&
				u.LastActiveAt != nil && !u.LastActiveAt.Before(activeSince),
		}
		if out.Photos == nil {
			out.Photos = []port.Photo{}
		}
		if u.Birthday != nil && (!hides || !profile.HideAge) {
			age := ageOn(*u.Birthday, now)
			out.Age = &age
		}
		// DIS-114: a traveller shows their passport city, never a distance.
		if passporting {
			place := away.Place
			out.PassportPlace = &place
		} else if (!hides || !profile.HideDistance) && fromLat != nil && fromLng != nil && u.Lat != nil && u.Lng != nil {
			d := displayDistanceKm(*fromLat, *fromLng, *u.Lat, *u.Lng)
			out.DistanceKm = &d
		}
		if v, ok := videos[u.ID]; ok {
			out.Video = &v
		}
		if sp, ok := spotify[u.ID]; ok {
			out.Spotify = &sp
		}
		if profile.ShowGender {
			out.Gender = u.Gender
		}
		var mainPhoto string
		if len(out.Photos) > 0 {
			mainPhoto = out.Photos[0].ID
		}
		out.Verified = badgeValid(profile, mainPhoto)
		result[u.ID] = out
	}
	return result, nil
}

// hidingAgeDistance is DIS-86, DIS-87: members with a hide flag stored whose plan still grants it.
func (s *Service) hidingAgeDistance(ctx context.Context, ids []string, profiles map[string]*model.Profile) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range ids {
		p := profiles[id]
		if p == nil || (!p.HideAge && !p.HideDistance) {
			continue
		}
		ok, err := s.Entitlements.Has(ctx, id, enum.PaidFeatureHideAgeDistance)
		if err != nil {
			return nil, err
		}
		out[id] = ok
	}
	return out, nil
}

// badgeValid is PRO-131: the badge holds while the current main photo is one of the photos
// checked at verification.
func badgeValid(p *model.Profile, mainPhotoID string) bool {
	return p != nil && p.VerifiedAt != nil && mainPhotoID != "" && slices.Contains(p.VerifiedPhotoIDs, mainPhotoID)
}

// displayDistanceKm is PRO-11: great-circle distance in whole km, rounded up, minimum 1.
func displayDistanceKm(lat1, lng1, lat2, lng2 float64) int {
	rad := math.Pi / 180
	dLat := (lat2 - lat1) * rad
	dLng := (lng2 - lng1) * rad
	a := math.Pow(math.Sin(dLat/2), 2) + math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Pow(math.Sin(dLng/2), 2)
	return max(1, int(math.Ceil(2*6371*math.Asin(math.Sqrt(a)))))
}
