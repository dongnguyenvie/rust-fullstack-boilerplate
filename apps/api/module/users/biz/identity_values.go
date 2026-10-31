package biz

import (
	"strings"

	"api/internal/enum"
	authport "api/module/auth/port"
)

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

// IdentityValues are the canonical strings shared with the ban list (moderation). Placeholder addresses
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
