package contract

import (
	"errors"
	"strings"
	"testing"
	"time"

	"api/component/tokenprovider"
)

// TokenProvider runs the tokenprovider.Provider suite; other is a provider with a different key
// pair whose tokens p must reject.
func TokenProvider(t *testing.T, p, other tokenprovider.Provider) {
	claims := tokenprovider.Claims{Subject: "user-1", SessionID: "sess-1", Audience: tokenprovider.AudienceMember, ID: "jti-1"}
	t.Run("issue then parse round trips the claims", func(t *testing.T) {
		tok, err := p.Issue(claims, time.Minute)
		if err != nil || tok.Value == "" {
			t.Fatalf("issue: %v", err)
		}
		if d := time.Until(tok.ExpiresAt); d < 50*time.Second || d > time.Minute+time.Second {
			t.Fatalf("expiry in %s", d)
		}
		got, err := p.Parse(tok.Value, tokenprovider.AudienceMember)
		if err != nil {
			t.Fatal(err)
		}
		if got.Subject != "user-1" || got.SessionID != "sess-1" || got.Audience != tokenprovider.AudienceMember || got.ID != "jti-1" {
			t.Fatalf("claims %+v", got)
		}
	})
	t.Run("wrong audience is invalid", func(t *testing.T) {
		tok, _ := p.Issue(claims, time.Minute)
		if _, err := p.Parse(tok.Value, tokenprovider.AudienceAdmin); !errors.Is(err, tokenprovider.ErrInvalid) {
			t.Fatalf("member token as admin: %v", err)
		}
	})
	t.Run("expired", func(t *testing.T) {
		tok, _ := p.Issue(claims, -time.Minute)
		if _, err := p.Parse(tok.Value, tokenprovider.AudienceMember); !errors.Is(err, tokenprovider.ErrExpired) {
			t.Fatalf("expired token: %v", err)
		}
	})
	t.Run("foreign signature is invalid", func(t *testing.T) {
		tok, _ := other.Issue(claims, time.Minute)
		if _, err := p.Parse(tok.Value, tokenprovider.AudienceMember); !errors.Is(err, tokenprovider.ErrInvalid) {
			t.Fatalf("foreign token: %v", err)
		}
	})
	t.Run("tampered and garbage tokens are invalid", func(t *testing.T) {
		tok, _ := p.Issue(claims, time.Minute)
		parts := strings.Split(tok.Value, ".")
		tampered := parts[0] + "." + parts[1] + "x." + parts[2]
		for _, bad := range []string{"", "abc", tampered, tok.Value + "x"} {
			if _, err := p.Parse(bad, tokenprovider.AudienceMember); !errors.Is(err, tokenprovider.ErrInvalid) {
				t.Fatalf("%q: %v", bad, err)
			}
		}
	})
	t.Run("alg none is refused", func(t *testing.T) {
		none := "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1c2VyLTEiLCJhdWQiOiJtZW1iZXIifQ."
		if _, err := p.Parse(none, tokenprovider.AudienceMember); err == nil {
			t.Fatal("unsigned token accepted")
		}
	})
}
