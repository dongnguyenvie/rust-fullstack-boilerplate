package biz

import (
	"context"
	"errors"
	"strings"
	"time"

	"api/common/apperror"
	"api/component/crypto"
	"api/internal/enum"
	authport "api/module/auth/port"
)

// UnderageStore keeps the HMACs of identity values that failed the 18+ check (P1.2, ACC-74).
type UnderageStore interface {
	AnyUnderageBlock(ctx context.Context, hashes []string, now time.Time) (bool, error)
}

// IdentityValue is one canonical identity value (ACC-70, ACC-156); Kind is email, phone or subject.
type IdentityValue struct {
	Kind  string
	Value string
}

// canonicalEmail is the ban-list form of an address (ACC-73).
func canonicalEmail(raw string) string {
	local, domain, _ := strings.Cut(strings.ToLower(strings.TrimSpace(raw)), "@")
	name, _, _ := strings.Cut(local, "+")
	if domain == "gmail.com" || domain == "googlemail.com" {
		domain = "gmail.com"
		name = strings.ReplaceAll(name, ".", "")
	}
	return name + "@" + domain
}

// canonicalPhone keeps only `+` and digits (ACC-156).
func canonicalPhone(raw string) string {
	return strings.Map(func(r rune) rune {
		if r == '+' || (r >= '0' && r <= '9') {
			return r
		}
		return -1
	}, raw)
}

func providerSubject(provider, subject string) string {
	return strings.ToLower(provider) + ":" + subject
}

// IdentityValues are the canonical strings shared by the ban list (moderation) and the underage
// block, so a value blocked by one hashes the same in the other. Placeholder addresses
// (`*.invalid`) are not identity values.
func IdentityValues(emails []string, identities []authport.UserIdentity) []IdentityValue {
	seen := map[string]bool{}
	var out []IdentityValue
	add := func(kind, value string) {
		if !seen[value] {
			seen[value] = true
			out = append(out, IdentityValue{Kind: kind, Value: value})
		}
	}
	addEmail := func(raw string) {
		if strings.Contains(raw, "@") && !strings.HasSuffix(raw, ".invalid") {
			add("email", canonicalEmail(raw))
		}
	}
	for _, e := range emails {
		addEmail(e)
	}
	for _, i := range identities {
		if i.Email != nil {
			addEmail(*i.Email)
		}
		switch i.Provider {
		case string(enum.AuthProviderPhone):
			add("phone", canonicalPhone(i.ProviderUserID))
		case string(enum.AuthProviderEmail):
		default:
			add("subject", providerSubject(i.Provider, i.ProviderUserID))
		}
	}
	return out
}

// underage is the HMAC side of the 18+ block, shared by the birthday and the deletion use cases.
type underage struct {
	store UnderageStore
	d     Deps
}

// hashes are HMAC-SHA256(BAN_LIST_SECRET, value), the hash both lists store.
func (u underage) hashes(identities []authport.UserIdentity) ([]string, error) {
	values := IdentityValues(nil, identities)
	if len(values) == 0 {
		return nil, nil
	}
	if u.d.Settings.BanListSecret == "" {
		return nil, apperror.Internal(errors.New("BAN_LIST_SECRET is not set"))
	}
	out := make([]string, len(values))
	for i, v := range values {
		out[i] = crypto.HMACSHA256([]byte(u.d.Settings.BanListSecret), []byte(v.Value))
	}
	return out, nil
}

func (u underage) blocked(ctx context.Context, identities []authport.UserIdentity) (bool, error) {
	hashes, err := u.hashes(identities)
	if err != nil || len(hashes) == 0 {
		return false, err
	}
	return u.store.AnyUnderageBlock(ctx, hashes, u.d.Clock.Now())
}
