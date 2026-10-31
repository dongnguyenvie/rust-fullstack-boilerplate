// Package port is what other modules may use of the profiles module: the public profile of
// members (discovery, matches, chats), the admin detail section and the profile text, with the
// wire shapes (PublicProfile and its parts) that the other modules put on their own operations.
package port

import (
	"context"

	"api/module/profiles/biz"
)

// Adapter answers other modules from the profiles use cases.
type Adapter struct {
	publicProfiles *biz.PublicProfiles
	adminProfile   *biz.AdminProfile
	profileText    *biz.ProfileText
}

// New wraps the use cases.
func New(publicProfiles *biz.PublicProfiles, adminProfile *biz.AdminProfile, profileText *biz.ProfileText) *Adapter {
	return &Adapter{publicProfiles: publicProfiles, adminProfile: adminProfile, profileText: profileText}
}

// PublicProfiles is the batch public view; members hidden from the viewer are absent.
func (a *Adapter) PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]PublicProfile, error) {
	found, err := a.publicProfiles.Run(ctx, viewerID, userIDs)
	if err != nil {
		return nil, err
	}
	out := make(map[string]PublicProfile, len(found))
	for id, p := range found {
		out[id] = PublicProfileOf(p)
	}
	return out, nil
}

// ProfileText is the free text of a profile (safety's report evidence, SAF-34).
type ProfileText = biz.ProfileTextView

// ProfileText reads the member's profile text; nil when the member has no profile.
func (a *Adapter) ProfileText(ctx context.Context, userID string) (*ProfileText, error) {
	return a.profileText.Run(ctx, userID)
}
