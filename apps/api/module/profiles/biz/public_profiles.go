package biz

import (
	"context"
	"math"
	"slices"
	"time"

	"api/internal/enum"
	photosport "api/module/photos/port"
	"api/module/profiles/model"
)

// PassportPlace is a Passport city as other members see it (DIS-114).
type PassportPlace struct {
	ID          string
	Name        string
	CountryCode string
	CountryName string
}

// AppliedPassport is a member swiping from a Passport city: where they count as being, and the
// city in the viewer's locale.
type AppliedPassport struct {
	Lat, Lng float64
	Place    PassportPlace
}

// Passports is what profiles asks of the users module's Passport (DIS-113, DIS-114).
type Passports interface {
	Applied(ctx context.Context, userIDs []string, locale string) (map[string]AppliedPassport, error)
}

// Blocks answers whether members are a blocked pair with the viewer, either direction (P2.1).
type Blocks interface {
	// BlockedAmong is the subset of userIDs viewerID blocked or was blocked by; one query.
	BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
}

// Photos is what profiles asks of the photos module.
type Photos interface {
	VisiblePhotos(ctx context.Context, userIDs []string) (map[string][]photosport.Photo, error)
	VisibleVideos(ctx context.Context, userIDs []string) (map[string]photosport.ProfileVideo, error)
}

// PublicProfilesStore is what the public profile views need from storage.
type PublicProfilesStore interface {
	PublicSpotifyStore
	Profiles(ctx context.Context, userIDs []string) ([]model.Profile, error)
	Prompts(ctx context.Context, userIDs []string) ([]model.ProfilePrompt, error)
}

// PublicProfiles is the batch view for discovery, matches and chats: a fixed number of queries
// whatever the number of ids.
type PublicProfiles struct {
	store   PublicProfilesStore
	d       Deps
	spotify *PublicSpotifyReads
}

// NewPublicProfiles returns the use case.
func NewPublicProfiles(store PublicProfilesStore, d Deps) *PublicProfiles {
	return &PublicProfiles{store: store, d: d, spotify: NewPublicSpotifyReads(store, d)}
}

// publicBatch is what one run loaded: the facts of the visible members and the viewer's side.
type publicBatch struct {
	viewerID            string
	viewer              Viewer
	now                 time.Time
	profiles            map[string]*model.Profile
	prompts             map[string][]model.ProfilePrompt
	photos              map[string][]photosport.Photo
	videos              map[string]photosport.ProfileVideo
	passports           map[string]AppliedPassport
	spotify             map[string]PublicSpotify
	hiding              map[string]bool
	fromLat, fromLng    *float64
	viewerShowsActivity bool
}

// Run is the public view of each member among userIDs. Members who are not visible (not active /
// paused / hidden, or a blocked pair with the viewer, P2.1) are absent.
func (u *PublicProfiles) Run(ctx context.Context, viewerID string, userIDs []string) (map[string]PublicProfile, error) {
	result := map[string]PublicProfile{}
	ids, others := distinctIDs(viewerID, userIDs)
	if len(ids) == 0 {
		return result, nil
	}
	viewer, visible, err := u.visible(ctx, viewerID, ids, others)
	if err != nil || len(visible) == 0 {
		return result, err
	}
	batch, err := u.load(ctx, viewerID, viewer, visible)
	if err != nil {
		return nil, err
	}
	for _, m := range visible {
		result[m.ID] = batch.profileOf(m)
	}
	return result, nil
}

// distinctIDs are the ids without repeats, and those of them that are not the viewer.
func distinctIDs(viewerID string, userIDs []string) (ids, others []string) {
	for _, id := range userIDs {
		if !slices.Contains(ids, id) {
			ids = append(ids, id)
			if id != viewerID {
				others = append(others, id)
			}
		}
	}
	return ids, others
}

// visible are the members among ids the viewer may open: shown by users and not a blocked pair.
func (u *PublicProfiles) visible(ctx context.Context, viewerID string, ids, others []string) (Viewer, []PublicMember, error) {
	viewer, err := u.d.Members.Viewer(ctx, viewerID)
	if err != nil {
		return Viewer{}, nil, err
	}
	users, err := u.d.Members.Visible(ctx, ids)
	if err != nil {
		return Viewer{}, nil, err
	}
	blocked, err := u.d.Blocks.BlockedAmong(ctx, viewerID, others)
	if err != nil {
		return Viewer{}, nil, err
	}
	var visible []PublicMember
	for _, m := range users {
		if !blocked[m.ID] {
			visible = append(visible, m)
		}
	}
	return viewer, visible, nil
}

// load reads everything the views need, one query per kind whatever the number of members.
func (u *PublicProfiles) load(ctx context.Context, viewerID string, viewer Viewer, visible []PublicMember) (*publicBatch, error) {
	ids := make([]string, len(visible))
	for i, m := range visible {
		ids[i] = m.ID
	}
	withViewer := append(slices.Clone(ids), viewerID)
	b := &publicBatch{viewerID: viewerID, viewer: viewer, now: u.d.Clock.Now(), profiles: map[string]*model.Profile{}, prompts: map[string][]model.ProfilePrompt{}}
	rows, err := u.store.Profiles(ctx, withViewer)
	if err != nil {
		return nil, err
	}
	if b.photos, err = u.d.Photos.VisiblePhotos(ctx, ids); err != nil {
		return nil, err
	}
	if b.passports, err = u.d.Passports.Applied(ctx, withViewer, viewer.Locale); err != nil {
		return nil, err
	}
	promptRows, err := u.store.Prompts(ctx, ids)
	if err != nil {
		return nil, err
	}
	if b.videos, err = u.d.Photos.VisibleVideos(ctx, ids); err != nil {
		return nil, err
	}
	if b.spotify, err = u.spotify.Run(ctx, ids); err != nil {
		return nil, err
	}
	for _, r := range promptRows {
		b.prompts[r.UserID] = append(b.prompts[r.UserID], r)
	}
	for i := range rows {
		b.profiles[rows[i].UserID] = &rows[i]
	}
	// DIS-113: a passporting viewer measures from the passport city.
	b.fromLat, b.fromLng = viewer.Lat, viewer.Lng
	if p, ok := b.passports[viewerID]; ok {
		b.fromLat, b.fromLng = &p.Lat, &p.Lng
	}
	// DIS-82: reciprocal opt-out; a viewer who hides their dot sees nobody's.
	b.viewerShowsActivity = true
	if vp := b.profiles[viewerID]; vp != nil {
		b.viewerShowsActivity = vp.ShowRecentlyActive
	}
	if b.hiding, err = u.hidingAgeDistance(ctx, ids, b.profiles); err != nil {
		return nil, err
	}
	return b, nil
}

// hidingAgeDistance is DIS-86, DIS-87: members with a hide flag stored whose plan still grants it.
func (u *PublicProfiles) hidingAgeDistance(ctx context.Context, ids []string, profiles map[string]*model.Profile) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range ids {
		p := profiles[id]
		if p == nil || (!p.HideAge && !p.HideDistance) {
			continue
		}
		ok, err := u.d.Entitlements.Has(ctx, id, enum.PaidFeatureHideAgeDistance)
		if err != nil {
			return nil, err
		}
		out[id] = ok
	}
	return out, nil
}

// profileOf is the view of one visible member as the viewer sees it.
func (b *publicBatch) profileOf(m PublicMember) PublicProfile {
	profile := b.profiles[m.ID]
	if profile == nil {
		p := model.NewProfile(m.ID, b.now)
		profile = &p
	}
	activeSince := b.now.Add(-model.RecentlyActiveWindow)
	out := PublicProfile{
		UserID: m.ID, FirstName: m.FirstName, Photos: b.photos[m.ID], Bio: profile.Bio,
		Interests: nonNil(profile.Interests), JobTitle: profile.JobTitle, Company: profile.Company,
		School: profile.School, HeightCm: profile.HeightCm,
		LookingFor: enumPtr[enum.LookingFor](profile.LookingFor), Lifestyle: toLifestyle(profile),
		Prompts: toPrompts(b.prompts[m.ID]),
		RecentlyActive: b.viewerShowsActivity && profile.ShowRecentlyActive &&
			m.LastActiveAt != nil && !m.LastActiveAt.Before(activeSince),
	}
	if out.Photos == nil {
		out.Photos = []photosport.Photo{}
	}
	b.setAgeAndPlace(&out, m, profile)
	if v, ok := b.videos[m.ID]; ok {
		out.Video = &v
	}
	if sp, ok := b.spotify[m.ID]; ok {
		out.Spotify = &sp
	}
	if profile.ShowGender {
		out.Gender = m.Gender
	}
	var mainPhoto string
	if len(out.Photos) > 0 {
		mainPhoto = out.Photos[0].ID
	}
	out.Verified = badgeValid(profile, mainPhoto)
	return out
}

// setAgeAndPlace fills the age and the distance or the Passport city, which the member may hide.
func (b *publicBatch) setAgeAndPlace(out *PublicProfile, m PublicMember, profile *model.Profile) {
	hides := b.hiding[m.ID]
	if m.Birthday != nil && (!hides || !profile.HideAge) {
		age := ageOn(*m.Birthday, b.now)
		out.Age = &age
	}
	// DIS-114: a traveller shows their passport city, never a distance.
	if away, passporting := b.passports[m.ID]; passporting {
		place := away.Place
		out.PassportPlace = &place
		return
	}
	if (!hides || !profile.HideDistance) && b.fromLat != nil && b.fromLng != nil && m.Lat != nil && m.Lng != nil {
		d := displayDistanceKm(*b.fromLat, *b.fromLng, *m.Lat, *m.Lng)
		out.DistanceKm = &d
	}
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
