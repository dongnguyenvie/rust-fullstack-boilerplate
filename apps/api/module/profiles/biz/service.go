// Package biz holds the profiles use cases: the member's own profile (PRO-30..38, PRO-80..83,
// PRO-140..142), pause (PRO-60..63), discovery settings (PRO-50..55), the public profile others
// see (P3, PRO-11, PRO-25), Spotify (PRO-160..167) and the profile side of the account lifecycle.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/cache"
	"api/component/crypto"
	"api/component/pubsub"
	"api/internal/enum"
	"api/module/photos/port"
	"api/module/profiles/model"
)

// Store is the profiles storage.
type Store interface {
	Profile(ctx context.Context, userID string) (*model.Profile, error)
	Profiles(ctx context.Context, userIDs []string) ([]model.Profile, error)
	Prompts(ctx context.Context, userIDs []string) ([]model.ProfilePrompt, error)
	// SaveProfile upserts the given columns of the member's profile and, when prompts is not nil,
	// replaces the prompts with it, in one transaction.
	SaveProfile(ctx context.Context, userID string, cols map[string]any, prompts *[]model.ProfilePrompt, now time.Time) error
	Discovery(ctx context.Context, userID string) (*model.DiscoveryPreference, error)
	SaveDiscovery(ctx context.Context, p model.DiscoveryPreference) error
	// EnsureDiscovery inserts p when the member has no settings row yet.
	EnsureDiscovery(ctx context.Context, p model.DiscoveryPreference) error
	// PurgeMember removes the member's profile, prompts, settings and connected accounts.
	PurgeMember(ctx context.Context, userID string) error

	Account(ctx context.Context, userID, provider string) (*model.ConnectedAccount, error)
	Accounts(ctx context.Context, userIDs []string, provider string) ([]model.ConnectedAccount, error)
	// StoreAccount upserts a by (user, provider) and removes the same external account from any
	// other member (one Spotify account belongs to one member, PRO-160).
	StoreAccount(ctx context.Context, a model.ConnectedAccount) error
	UpdateAccount(ctx context.Context, id string, cols map[string]any) error
	DeleteAccount(ctx context.Context, id string) error
	DeleteAccounts(ctx context.Context, userID, provider string) error
	StaleAccounts(ctx context.Context, provider string, before time.Time, limit int) ([]model.ConnectedAccount, error)
}

// Member is the account data of a member the profiles module reads.
type Member struct {
	Status       enum.MemberStatus
	Birthday     *time.Time
	InterestedIn []enum.Gender
}

// PublicMember is the account data of a member shown on their public profile.
type PublicMember struct {
	ID           string
	FirstName    *string
	Birthday     *time.Time
	Gender       *enum.Gender
	Lat, Lng     *float64
	LastActiveAt *time.Time
}

// Viewer is where the viewing member is and the locale they read in.
type Viewer struct {
	Lat, Lng *float64
	Locale   string
}

// Members is what profiles asks of the users module (ENG-567: it never reads `users`).
type Members interface {
	// Member is the member's status, birthday and interestedIn; nil when there is no such member.
	Member(ctx context.Context, userID string) (*Member, error)
	// SetInterestedIn saves the genders the member wants to see (PRO-52).
	SetInterestedIn(ctx context.Context, userID string, genders []enum.Gender) error
	// TransitionStatus moves the member from → to; false when the member is not in from.
	TransitionStatus(ctx context.Context, userID string, from, to enum.MemberStatus) (bool, error)
	// Visible are the members among userIDs whose profile others may open (ACTIVE, PAUSED, HIDDEN).
	Visible(ctx context.Context, userIDs []string) ([]PublicMember, error)
	Viewer(ctx context.Context, userID string) (Viewer, error)
}

// PassportPlace is a Passport city as other members see it (DIS-114).
type PassportPlace struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	CountryCode string `json:"countryCode"`
	CountryName string `json:"countryName"`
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

// BlockChecker answers whether members are a blocked pair with the viewer, either direction (P2.1).
type BlockChecker interface {
	// BlockedAmong is the subset of userIDs viewerID blocked or was blocked by; one query.
	BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
}

// Entitlements answers whether a member holds a paid feature now (subscriptions).
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
}

// Photos is what profiles asks of the photos module.
type Photos interface {
	VisiblePhotos(ctx context.Context, userIDs []string) (map[string][]port.Photo, error)
	VisibleVideos(ctx context.Context, userIDs []string) (map[string]port.ProfileVideo, error)
}

// Deps are the collaborators of Service.
type Deps struct {
	Store        Store
	Members      Members
	Passports    Passports
	Blocks       BlockChecker
	Entitlements Entitlements
	Photos       Photos
	Spotify      SpotifyAPI
	Cache        cache.Cache
	Cipher       crypto.Cipher
	PubSub       pubsub.PubSub
	Clock        clock.Clock
	Log          *slog.Logger
	// SpotifyRedirectURI is SPOTIFY_REDIRECT_URI; PublicWebURL is where the web app lives.
	SpotifyRedirectURI string
	PublicWebURL       string
}

// Service holds every profiles use case.
type Service struct {
	Deps
	oauth cache.Typed[oauthState]
}

// New returns the service.
func New(d Deps) *Service {
	return &Service{Deps: d, oauth: cache.NewTyped[oauthState](d.Cache, "spotify:oauth:")}
}

// member is the member's account data; NOT_FOUND when missing or deleted.
func (s *Service) member(ctx context.Context, userID string) (*Member, error) {
	m, err := s.Members.Member(ctx, userID)
	if err != nil {
		return nil, err
	}
	if m == nil || m.Status == enum.MemberStatusDeleted {
		return nil, model.ErrNotFound
	}
	return m, nil
}

// ageOn is the age in whole years on now of a birthday stored as a UTC date; -1 before birth.
func ageOn(birthday, now time.Time) int {
	by, bm, bd := birthday.UTC().Date()
	ty, tm, td := now.UTC().Date()
	if by > ty || (by == ty && (bm > tm || (bm == tm && bd > td))) {
		return -1
	}
	age := ty - by
	if tm < bm || (tm == bm && td < bd) {
		age--
	}
	return age
}
