package app

import (
	"context"

	"api/internal/enum"
	profilesbiz "api/module/profiles/biz"
	usersport "api/module/users/port"
)

// profilesMembers gives profiles the member reads and writes of users.
type profilesMembers struct {
	members usersport.Members
	reads   usersport.ProfilesReads
}

func genders(in []string) []enum.Gender {
	out := make([]enum.Gender, len(in))
	for i, g := range in {
		out[i] = enum.Gender(g)
	}
	return out
}

func (p profilesMembers) Member(ctx context.Context, userID string) (*profilesbiz.Member, error) {
	a, ok, err := p.members.Account(ctx, userID)
	if err != nil || !ok {
		return nil, err
	}
	return &profilesbiz.Member{Status: enum.MemberStatus(a.Status), Birthday: a.Birthday, InterestedIn: genders(a.InterestedIn)}, nil
}

func (p profilesMembers) SetInterestedIn(ctx context.Context, userID string, g []enum.Gender) error {
	raw := make([]string, len(g))
	for i, v := range g {
		raw[i] = string(v)
	}
	return p.members.SetInterestedIn(ctx, userID, raw)
}

func (p profilesMembers) TransitionStatus(ctx context.Context, userID string, from, to enum.MemberStatus) (bool, error) {
	return p.members.TransitionStatus(ctx, userID, string(from), string(to))
}

func (p profilesMembers) Visible(ctx context.Context, userIDs []string) ([]profilesbiz.PublicMember, error) {
	rows, err := p.reads.Visible(ctx, userIDs)
	var out []profilesbiz.PublicMember
	for _, a := range rows {
		m := profilesbiz.PublicMember{ID: a.ID, FirstName: a.FirstName, Birthday: a.Birthday, Lat: a.Lat, Lng: a.Lng, LastActiveAt: a.LastActiveAt}
		if a.Gender != nil {
			g := enum.Gender(*a.Gender)
			m.Gender = &g
		}
		out = append(out, m)
	}
	return out, err
}

func (p profilesMembers) Viewer(ctx context.Context, userID string) (profilesbiz.Viewer, error) {
	v, err := p.reads.Viewer(ctx, userID)
	return profilesbiz.Viewer{Lat: v.Lat, Lng: v.Lng, Locale: v.Locale}, err
}

// profilesPassports gives profiles the applied Passport cities of users.
type profilesPassports struct{ passports usersport.Passports }

func (p profilesPassports) Applied(ctx context.Context, userIDs []string, locale string) (map[string]profilesbiz.AppliedPassport, error) {
	places, err := p.passports.AppliedPassports(ctx, userIDs)
	out := make(map[string]profilesbiz.AppliedPassport, len(places))
	for id, pl := range places {
		out[id] = profilesbiz.AppliedPassport{Lat: pl.Lat, Lng: pl.Lng, Place: profilesbiz.PassportPlace{
			ID: pl.ID, Name: pl.Name, CountryCode: pl.CountryCode, CountryName: p.passports.CountryName(pl.CountryCode, locale),
		}}
	}
	return out, err
}
