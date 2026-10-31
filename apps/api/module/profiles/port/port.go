// Package port is what other modules may use of the profiles module: the public profile of
// members (discovery, matches, chats) and the admin detail section.
package port

import (
	"context"

	"api/module/profiles/biz"
)

// PublicProfile is what another member may see of a member.
type PublicProfile = biz.PublicProfile

// AdminProfile is the profile block of the admin detail page.
type AdminProfile = biz.AdminProfile

// Adapter answers other modules from the profiles use cases.
type Adapter struct{ svc *biz.Service }

// New wraps the service.
func New(svc *biz.Service) *Adapter { return &Adapter{svc: svc} }

// PublicProfiles is the batch public view; members hidden from the viewer are absent.
func (a *Adapter) PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]PublicProfile, error) {
	return a.svc.PublicProfiles(ctx, viewerID, userIDs)
}

// DetailSection is the "profile" block of a member's detail page in the admin console (the
// admin port's UserDetailSection).
type DetailSection struct{ svc *biz.Service }

// Section returns the admin detail section.
func (a *Adapter) Section() DetailSection { return DetailSection{svc: a.svc} }

// Name is the key of the section.
func (DetailSection) Name() string { return "profile" }

// Shape is the type of the section.
func (DetailSection) Shape() any { return biz.AdminProfile{} }

// Load reads the member's profile fields and discovery settings.
func (s DetailSection) Load(ctx context.Context, userID string, _ bool) (any, error) {
	return s.svc.AdminProfile(ctx, userID)
}

// ProfileText is the free text of a profile (safety's report evidence, SAF-34).
type ProfileText struct {
	Bio      *string
	JobTitle *string
	Company  *string
	School   *string
}

// ProfileText reads the member's profile text; nil when the member has no profile.
func (a *Adapter) ProfileText(ctx context.Context, userID string) (*ProfileText, error) {
	p, err := a.svc.Store.Profile(ctx, userID)
	if err != nil || p == nil {
		return nil, err
	}
	return &ProfileText{Bio: p.Bio, JobTitle: p.JobTitle, Company: p.Company, School: p.School}, nil
}
