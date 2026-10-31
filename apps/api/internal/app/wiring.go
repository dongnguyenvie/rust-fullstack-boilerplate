package app

import (
	"context"
	"time"

	"api/internal/enum"
	authport "api/module/auth/port"
	filesport "api/module/files/port"
	moderationbiz "api/module/moderation/biz"
	moderationport "api/module/moderation/port"
	photosbiz "api/module/photos/biz"
	profilesbiz "api/module/profiles/biz"
	safetybiz "api/module/safety/biz"
	usersport "api/module/users/port"
)

// Adapters onto the ports of merged modules. The modules are built in one list and some depend on
// each other, so an adapter reads the provider through wiring at call time; modules fills it as each
// module is built (every call happens after startup).
type wiring struct {
	users      usersport.Members
	passports  usersport.Passports
	moderation *moderationport.Adapter
	blocks     interface {
		BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
	}
	safetyPorts
	endMatches func(ctx context.Context, userID string) error
	revoke     func(ctx context.Context, userID string) error
	resolve    func(ctx context.Context, messageID string, approved bool) error
}

// photosFiles gives photos the files module (presign, confirm with the object key, attach, release).
type photosFiles struct{ f filesport.Files }

func (p photosFiles) Presign(ctx context.Context, userID string, in photosbiz.UploadRequest) (photosbiz.UploadSlot, error) {
	up, err := p.f.Presign(ctx, userID, filesport.PresignInput{
		Filename: in.Filename, ContentType: in.ContentType, FileSize: in.Size, FeatureType: in.FeatureType,
	})
	return photosbiz.UploadSlot{FileID: up.File.ID, URL: up.UploadURL, ExpiresAt: up.ExpiresAt}, err
}

func (p photosFiles) Confirm(ctx context.Context, fileID, userID string) (photosbiz.UploadedFile, error) {
	f, err := p.f.Confirm(ctx, fileID, userID)
	return photosbiz.UploadedFile{
		ID: f.ID, Key: f.StorageKey, Bucket: f.Bucket, ContentType: f.ContentType, Size: f.Size, FeatureType: f.FeatureType,
	}, err
}

func (p photosFiles) Attach(ctx context.Context, fileID, userID string) (bool, error) {
	return p.f.Attach(ctx, fileID, userID)
}

func (p photosFiles) Release(ctx context.Context, fileID string) error {
	return p.f.Release(ctx, fileID)
}

// verificationFiles gives moderation the files module for the selfie of a verification.
type verificationFiles struct{ f filesport.Files }

func (v verificationFiles) Presign(ctx context.Context, userID, contentType string, size int) (moderationbiz.UploadSlot, error) {
	up, err := v.f.Presign(ctx, userID, filesport.PresignInput{
		Filename: "selfie", ContentType: contentType, FileSize: size, FeatureType: enum.FileFeatureTypeVerificationSelfie,
	})
	return moderationbiz.UploadSlot{FileID: up.File.ID, URL: up.UploadURL, ExpiresAt: up.ExpiresAt}, err
}

func (v verificationFiles) Confirm(ctx context.Context, fileID, userID string) (moderationbiz.UploadedFile, error) {
	f, err := v.f.Confirm(ctx, fileID, userID)
	return moderationbiz.UploadedFile{ID: f.ID, Key: f.StorageKey, Bucket: f.Bucket}, err
}

func (v verificationFiles) Attach(ctx context.Context, fileID, userID string) (bool, error) {
	return v.f.Attach(ctx, fileID, userID)
}

func (v verificationFiles) Release(ctx context.Context, fileID string) error {
	return v.f.Release(ctx, fileID)
}

// onboarding tells photos whether a member is past onboarding.
type onboarding struct{ w *wiring }

func (o onboarding) OnboardingCompleted(ctx context.Context, userID string) (bool, error) {
	a, ok, err := o.w.users.Account(ctx, userID)
	return ok && a.OnboardingDone, err
}

// profileMembers gives profiles the member reads and writes of users.
type profileMembers struct{ w *wiring }

func genders(in []string) []enum.Gender {
	out := make([]enum.Gender, len(in))
	for i, g := range in {
		out[i] = enum.Gender(g)
	}
	return out
}

func (p profileMembers) Member(ctx context.Context, userID string) (*profilesbiz.Member, error) {
	a, ok, err := p.w.users.Account(ctx, userID)
	if err != nil || !ok {
		return nil, err
	}
	return &profilesbiz.Member{Status: enum.MemberStatus(a.Status), Birthday: a.Birthday, InterestedIn: genders(a.InterestedIn)}, nil
}

func (p profileMembers) SetInterestedIn(ctx context.Context, userID string, g []enum.Gender) error {
	raw := make([]string, len(g))
	for i, v := range g {
		raw[i] = string(v)
	}
	return p.w.users.SetInterestedIn(ctx, userID, raw)
}

func (p profileMembers) TransitionStatus(ctx context.Context, userID string, from, to enum.MemberStatus) (bool, error) {
	return p.w.users.TransitionStatus(ctx, userID, string(from), string(to))
}

func (p profileMembers) Visible(ctx context.Context, userIDs []string) ([]profilesbiz.PublicMember, error) {
	rows, err := p.w.users.AccountsByID(ctx, userIDs)
	var out []profilesbiz.PublicMember
	for _, a := range rows {
		switch enum.MemberStatus(a.Status) {
		case enum.MemberStatusActive, enum.MemberStatusPaused, enum.MemberStatusHidden:
		default:
			continue
		}
		m := profilesbiz.PublicMember{ID: a.ID, FirstName: a.FirstName, Birthday: a.Birthday, Lat: a.Lat, Lng: a.Lng, LastActiveAt: a.LastActiveAt}
		if a.Gender != nil {
			g := enum.Gender(*a.Gender)
			m.Gender = &g
		}
		out = append(out, m)
	}
	return out, err
}

func (p profileMembers) Viewer(ctx context.Context, userID string) (profilesbiz.Viewer, error) {
	a, _, err := p.w.users.Account(ctx, userID)
	v := profilesbiz.Viewer{Lat: a.Lat, Lng: a.Lng, Locale: a.Locale}
	if v.Locale == "" {
		v.Locale = string(enum.LocaleEn)
	}
	return v, err
}

// profilePassports gives profiles the applied Passport cities of users.
type profilePassports struct{ w *wiring }

func (p profilePassports) Applied(ctx context.Context, userIDs []string, locale string) (map[string]profilesbiz.AppliedPassport, error) {
	places, err := p.w.passports.AppliedPassports(ctx, userIDs)
	out := make(map[string]profilesbiz.AppliedPassport, len(places))
	for id, pl := range places {
		out[id] = profilesbiz.AppliedPassport{Lat: pl.Lat, Lng: pl.Lng, Place: profilesbiz.PassportPlace{
			ID: pl.ID, Name: pl.Name, CountryCode: pl.CountryCode, CountryName: p.w.passports.CountryName(pl.CountryCode, locale),
		}}
	}
	return out, err
}

// banList answers auth's and users' ban-list checks from moderation.
type banList struct{ w *wiring }

func (b banList) IsBanned(ctx context.Context, q authport.BanListQuery) (bool, error) {
	return b.w.moderation.IsBanned(ctx, moderationport.BanQuery{Email: q.Email, Subject: q.Subject, Phone: q.Phone})
}

// sanctionAppeals gives auth the appeal offer of a ban or suspension refusal.
type sanctionAppeals struct{ w *wiring }

func offer(o moderationport.AppealOffer) authport.AppealOffer {
	return authport.AppealOffer{AppealStatus: string(o.Status), ReasonCategory: o.ReasonCategory, AppealToken: o.Token}
}

func (s sanctionAppeals) ForUser(ctx context.Context, userID string) (authport.AppealOffer, error) {
	o, err := s.w.moderation.OfferForUser(ctx, userID)
	return offer(o), err
}

func (s sanctionAppeals) ForBanList(ctx context.Context, q authport.BanListQuery) (authport.AppealOffer, error) {
	o, err := s.w.moderation.OfferForBan(ctx, moderationport.BanQuery{Email: q.Email, Subject: q.Subject, Phone: q.Phone})
	return offer(o), err
}

// moderationAccounts gives moderation the account state, sessions and matches of members.
type moderationAccounts struct{ w *wiring }

func (m moderationAccounts) States(ctx context.Context, ids []string) (map[string]moderationbiz.AccountState, error) {
	rows, err := m.w.users.AccountsByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	members, err := m.w.users.MembersByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	emails := make(map[string]string, len(members))
	for _, c := range members {
		if c.Email != nil {
			emails[c.ID] = *c.Email
		}
	}
	out := make(map[string]moderationbiz.AccountState, len(rows))
	for _, a := range rows {
		out[a.ID] = moderationbiz.AccountState{
			Exists: !a.Purged, Status: enum.MemberStatus(a.Status), SuspendedUntil: a.SuspendedUntil,
			OnboardingCompleted: a.OnboardingDone, FirstName: a.FirstName, Locale: a.Locale, Email: emails[a.ID],
		}
	}
	return out, nil
}

func (m moderationAccounts) SetStatus(ctx context.Context, userID string, status enum.MemberStatus, until *time.Time) error {
	return m.w.users.SetStatus(ctx, userID, string(status), until)
}

func (m moderationAccounts) RevokeSessions(ctx context.Context, userID string) error {
	return m.w.revoke(ctx, userID)
}

func (m moderationAccounts) EndMatches(ctx context.Context, userID string) error {
	return m.w.endMatches(ctx, userID)
}

func (m moderationAccounts) IdentityValues(ctx context.Context, userID string) ([]moderationbiz.IdentityValue, error) {
	rows, err := m.w.users.IdentityValues(ctx, userID)
	out := make([]moderationbiz.IdentityValue, len(rows))
	for i, r := range rows {
		out[i] = moderationbiz.IdentityValue{Kind: r.Kind, Value: r.Value}
	}
	return out, err
}

func (m moderationAccounts) ExpiredSuspensions(ctx context.Context, now time.Time, limit int) ([]string, error) {
	return m.w.users.ExpiredSuspensions(ctx, now, limit)
}

// moderationChats gives moderation the chat photo decision of chats.
type moderationChats struct{ w *wiring }

func (m moderationChats) ResolvePhoto(ctx context.Context, messageID string, approved bool) error {
	return m.w.resolve(ctx, messageID, approved)
}

// safetyMembers gives safety the member reads of users, profiles and photos.
type safetyMembers struct {
	w      *wiring
	photos interface {
		photosLive
		VisiblePhotos(ctx context.Context, userIDs []string) (map[string][]photosbiz.Photo, error)
	}
}

func (s safetyMembers) Exists(ctx context.Context, userID string) (bool, error) {
	a, ok, err := s.w.users.Account(ctx, userID)
	return ok && !a.Purged, err
}

func (s safetyMembers) Status(ctx context.Context, userID string) (enum.MemberStatus, bool, error) {
	a, ok, err := s.w.users.Account(ctx, userID)
	return enum.MemberStatus(a.Status), ok, err
}

func (s safetyMembers) TransitionStatus(ctx context.Context, userID string, from, to enum.MemberStatus) (bool, error) {
	return s.w.users.TransitionStatus(ctx, userID, string(from), string(to))
}

func (s safetyMembers) Cards(ctx context.Context, viewerID string, userIDs []string) (map[string]safetybiz.Card, error) {
	rows, err := s.w.users.AccountsByID(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	blocked, err := s.w.blocks.BlockedAmong(ctx, viewerID, userIDs)
	if err != nil {
		return nil, err
	}
	var shown []string
	byID := make(map[string]usersport.Account, len(rows))
	for _, a := range rows {
		switch enum.MemberStatus(a.Status) {
		case enum.MemberStatusSuspended, enum.MemberStatusBanned, enum.MemberStatusDeleted:
			continue
		}
		if !blocked[a.ID] {
			shown = append(shown, a.ID)
			byID[a.ID] = a
		}
	}
	photos, err := s.photos.VisiblePhotos(ctx, shown)
	if err != nil {
		return nil, err
	}
	out := make(map[string]safetybiz.Card, len(shown))
	for id, a := range byID {
		card := safetybiz.Card{UserID: id}
		if a.FirstName != nil {
			card.FirstName = *a.FirstName
		}
		if ps := photos[id]; len(ps) > 0 {
			u := ps[0].URL
			card.Photo = &u
		}
		out[id] = card
	}
	return out, nil
}

func (s safetyMembers) Identities(ctx context.Context, userID string) (safetybiz.Identities, error) {
	rows, err := s.w.users.IdentityValues(ctx, userID)
	var out safetybiz.Identities
	for _, r := range rows {
		switch r.Kind {
		case "phone":
			out.Phones = append(out.Phones, r.Value)
		case "email":
			out.Emails = append(out.Emails, r.Value)
		}
	}
	return out, err
}

func (s safetyMembers) IdentityChanges(ctx context.Context, since time.Time, limit int) ([]safetybiz.IdentityStamp, error) {
	rows, err := s.w.users.IdentityChanges(ctx, since, limit)
	out := make([]safetybiz.IdentityStamp, len(rows))
	for i, r := range rows {
		out[i] = safetybiz.IdentityStamp{UserID: r.UserID, ChangedAt: r.ChangedAt}
	}
	return out, err
}

// swipeGuard gives swipes the hard swipe rate limits of safety (SAF-24, SAF-27).
type swipeGuard struct {
	check func(ctx context.Context, userID string) (bool, time.Time, error)
}

func (g swipeGuard) Consume(ctx context.Context, userID string, _ time.Time) (*time.Time, error) {
	ok, resetsAt, err := g.check(ctx, userID)
	if err != nil || ok {
		return nil, err
	}
	return &resetsAt, nil
}
