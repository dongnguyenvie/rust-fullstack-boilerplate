package biz_test

import (
	"testing"
	"time"

	"api/common/apperror"
	"api/module/auth/biz"
)

func TestRefreshRotation(t *testing.T) {
	t.Run("a refresh returns a new refresh token and the old one stops being current", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "r@b.co")
		next, err := h.svc.RefreshSession(t.Context(), p.RefreshToken, device.DeviceID, sc().Meta)
		if err != nil {
			t.Fatal(err)
		}
		if next.RefreshToken == "" || next.RefreshToken == p.RefreshToken || next.AccessToken == "" {
			t.Fatalf("not rotated: %+v", next)
		}
		if next.User.ID != p.User.ID || next.NeedsConsent {
			t.Fatalf("%+v", next)
		}
		if _, err := h.svc.RefreshSession(t.Context(), next.RefreshToken, device.DeviceID, sc().Meta); err != nil {
			t.Fatalf("the new token refreshes: %v", err)
		}
	})
	t.Run("presenting a rotated token revokes the whole session (ACC-32)", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "r@b.co")
		next, _ := h.svc.RefreshSession(t.Context(), p.RefreshToken, device.DeviceID, sc().Meta)
		if _, err := h.svc.RefreshSession(t.Context(), p.RefreshToken, device.DeviceID, sc().Meta); code(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("reuse: %v", err)
		}
		if _, err := h.svc.RefreshSession(t.Context(), next.RefreshToken, device.DeviceID, sc().Meta); code(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("the thief's descendant token must be dead too: %v", err)
		}
	})
	t.Run("unknown token, other device and expired session are revoked", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "r@b.co")
		if _, err := h.svc.RefreshSession(t.Context(), "garbage", device.DeviceID, sc().Meta); code(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("unknown: %v", err)
		}
		if _, err := h.svc.RefreshSession(t.Context(), p.RefreshToken, "another-device", sc().Meta); code(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("other device: %v", err)
		}
		h.clk.Advance(31 * 24 * time.Hour)
		if _, err := h.svc.RefreshSession(t.Context(), p.RefreshToken, device.DeviceID, sc().Meta); code(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("expired: %v", err)
		}
	})
	t.Run("a banned member cannot refresh", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "r@b.co")
		h.store.members[p.User.ID].Status = "BANNED"
		if _, err := h.svc.RefreshSession(t.Context(), p.RefreshToken, device.DeviceID, sc().Meta); code(t, err) != apperror.CodeAccountBanned {
			t.Fatal(err)
		}
	})
	t.Run("concurrent refresh with one token rotates once", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "r@b.co")
		res := make(chan error, 8)
		for range 8 {
			go func() {
				_, err := h.svc.RefreshSession(t.Context(), p.RefreshToken, device.DeviceID, sc().Meta)
				res <- err
			}()
		}
		ok := 0
		for range 8 {
			if <-res == nil {
				ok++
			}
		}
		if ok != 1 {
			t.Fatalf("%d refreshes succeeded, want exactly 1", ok)
		}
	})
}

func TestMaxSessionsIsPassedToStore(t *testing.T) {
	h := newHarness(t, func(d *biz.Deps) { d.Settings.MaxSessions = 3 })
	h.signIn(t, "m@b.co")
	if h.store.maxSessions != 3 {
		t.Fatalf("store got max %d", h.store.maxSessions)
	}
	h2 := newHarness(t, func(d *biz.Deps) { d.Settings.MaxSessions = 0 })
	h2.signIn(t, "m@b.co")
	if h2.store.maxSessions != 1 {
		t.Fatalf("a zero setting must still keep one session, got %d", h2.store.maxSessions)
	}
}

func TestSignOutAndValidate(t *testing.T) {
	t.Run("access token of a live session validates; sign out ends it at once", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "v@b.co")
		m, err := h.svc.ValidateMemberToken(t.Context(), p.AccessToken)
		if err != nil || m.UserID != p.User.ID || m.SessionID == "" {
			t.Fatalf("%+v %v", m, err)
		}
		// cached now: revoking must still end it immediately
		if err := h.svc.SignOut(t.Context(), m.SessionID); err != nil {
			t.Fatal(err)
		}
		if _, err := h.svc.ValidateMemberToken(t.Context(), p.AccessToken); err == nil {
			t.Fatal("a signed out session must not validate (cache must be dropped)")
		}
	})
	t.Run("a deleted member's token stops validating", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "v@b.co")
		h.store.members[p.User.ID].Status = "DELETED"
		if _, err := h.svc.ValidateMemberToken(t.Context(), p.AccessToken); err == nil {
			t.Fatal("deleted member validated")
		}
	})
	t.Run("an admin token or garbage is refused", func(t *testing.T) {
		h := newHarness(t)
		for _, tok := range []string{"", "x", "u|s|admin"} {
			if _, err := h.svc.ValidateMemberToken(t.Context(), tok); err == nil {
				t.Fatalf("%q accepted", tok)
			}
		}
	})
	t.Run("sign out everywhere ends all sessions", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "v@b.co")
		if err := h.svc.SignOutEverywhere(t.Context(), p.User.ID); err != nil {
			t.Fatal(err)
		}
		list, _ := h.svc.MySessions(t.Context(), p.User.ID, "")
		if len(list) != 0 {
			t.Fatalf("%d sessions left", len(list))
		}
	})
	t.Run("a member can revoke only their own session", func(t *testing.T) {
		h := newHarness(t)
		a := h.signIn(t, "a@b.co")
		b := signInAgain(t, h, "b@b.co")
		sa, _ := h.svc.MySessions(t.Context(), a.User.ID, "")
		if len(sa) != 1 {
			t.Fatalf("sessions %d", len(sa))
		}
		if ok, _ := h.svc.RevokeSession(t.Context(), b.User.ID, sa[0].ID); ok {
			t.Fatal("revoked someone else's session")
		}
		if ok, _ := h.svc.RevokeSession(t.Context(), a.User.ID, sa[0].ID); !ok {
			t.Fatal("own session not revoked")
		}
	})
	t.Run("my sessions flags the current one", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "a@b.co")
		m, _ := h.svc.ValidateMemberToken(t.Context(), p.AccessToken)
		list, _ := h.svc.MySessions(t.Context(), p.User.ID, m.SessionID)
		if len(list) != 1 || !list[0].IsCurrent {
			t.Fatalf("%+v", list)
		}
	})
}

func TestConsent(t *testing.T) {
	h := newHarness(t)
	p := h.signIn(t, "c@b.co")
	if ok, _ := h.svc.HasCurrentConsent(t.Context(), p.User.ID); !ok {
		t.Fatal("a new member accepted the current versions at sign-in")
	}
	if ok, _ := h.svc.HasCurrentConsent(t.Context(), "someone-else"); ok {
		t.Fatal("no consent rows, no consent")
	}
	if err := h.svc.AcceptConsent(t.Context(), "someone-else", biz.ConsentVersions{TermsVersion: "old", PrivacyVersion: "p1"}, sc().Meta); code(t, err) != apperror.CodeConsentOutdated {
		t.Fatalf("only the current versions are accepted: %v", err)
	}
	if err := h.svc.AcceptConsent(t.Context(), "someone-else", *consent, sc().Meta); err != nil {
		t.Fatal(err)
	}
	if ok, _ := h.svc.HasCurrentConsent(t.Context(), "someone-else"); !ok {
		t.Fatal("accepted consent must count")
	}
}
