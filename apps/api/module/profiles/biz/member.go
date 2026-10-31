package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/profiles/model"
)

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

// memberOf is the member's account data; NOT_FOUND when missing or deleted.
func memberOf(ctx context.Context, members Members, userID string) (*Member, error) {
	m, err := members.Member(ctx, userID)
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
