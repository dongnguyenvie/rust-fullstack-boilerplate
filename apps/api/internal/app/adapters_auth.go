package app

import (
	"context"
	"time"

	authport "api/module/auth/port"
	moderationport "api/module/moderation/port"
	usersport "api/module/users/port"
)

// authLate holds the providers auth is built before; modules.go sets each once it is built, and
// every call happens after startup.
type authLate struct {
	// users takes auth's Accounts (auth ↔ users).
	users usersport.AuthReads
	// moderation takes auth's session revocation (auth ↔ moderation).
	moderation *moderationport.Adapter
}

// authMembers gives auth the users row (sign-in, the member token check, ENG-567).
type authMembers struct{ late *authLate }

func (m authMembers) Find(ctx context.Context, id string) (*usersport.AuthMember, error) {
	return m.late.users.Find(ctx, id)
}

func (m authMembers) Create(ctx context.Context, member usersport.AuthMember) error {
	return m.late.users.Create(ctx, member)
}

func (m authMembers) SetName(ctx context.Context, id, name string) error {
	return m.late.users.SetName(ctx, id, name)
}

func (m authMembers) TouchLastActive(ctx context.Context, id string, now time.Time, throttle time.Duration) error {
	return m.late.users.TouchLastActive(ctx, id, now, throttle)
}

// authBans answers auth's ban-list check from moderation.
type authBans struct{ late *authLate }

func (b authBans) IsBanned(ctx context.Context, q authport.BanListQuery) (bool, error) {
	return b.late.moderation.IsBanned(ctx, banQuery(q))
}

func banQuery(q authport.BanListQuery) moderationport.BanQuery {
	return moderationport.BanQuery{Email: q.Email, Subject: q.Subject, Phone: q.Phone}
}

// authAppeals gives auth the appeal offer of a ban or suspension refusal.
type authAppeals struct{ late *authLate }

func appealOffer(o moderationport.AppealOffer) authport.AppealOffer {
	return authport.AppealOffer{AppealStatus: string(o.Status), ReasonCategory: o.ReasonCategory, AppealToken: o.Token}
}

func (a authAppeals) ForUser(ctx context.Context, userID string) (authport.AppealOffer, error) {
	o, err := a.late.moderation.OfferForUser(ctx, userID)
	return appealOffer(o), err
}

func (a authAppeals) ForBanList(ctx context.Context, q authport.BanListQuery) (authport.AppealOffer, error) {
	o, err := a.late.moderation.OfferForBan(ctx, banQuery(q))
	return appealOffer(o), err
}
