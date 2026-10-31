package biz

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"strings"

	"api/common/ids"
	"api/internal/enum"
	"api/module/notifications/model"
)

// unsubscribeKey signs the unsubscribe link of MKT-16: `base64url(userId).base64url(HMAC-SHA256(userId))`.
// No expiry, so a link in an old email keeps working.
type unsubscribeKey string

func (k unsubscribeKey) sign(userID string) string {
	return base64.RawURLEncoding.EncodeToString([]byte(userID)) + "." + k.mac(userID)
}

func (k unsubscribeKey) mac(userID string) string {
	m := hmac.New(sha256.New, []byte(k))
	m.Write([]byte(userID))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

// verify returns the member id, or false for anything not signed by us.
func (k unsubscribeKey) verify(token string) (string, bool) {
	if token == "" || len(token) > 200 {
		return "", false
	}
	idPart, macPart, ok := strings.Cut(token, ".")
	if !ok || idPart == "" || macPart == "" {
		return "", false
	}
	raw, err := base64.RawURLEncoding.DecodeString(idPart)
	if err != nil {
		return "", false
	}
	userID := string(raw)
	if !hmac.Equal([]byte(k.mac(userID)), []byte(macPart)) {
		return "", false
	}
	return userID, true
}

// UnsubscribeStore is what unsubscribing needs from storage.
type UnsubscribeStore interface {
	SetConsentStore
}

// Unsubscribe is MKT-14..16: the signed token is the authority, no session. A test-send token (no
// member) is accepted and changes nothing.
type Unsubscribe struct {
	key     unsubscribeKey
	members MailMembers
	set     *SetConsent
}

// NewUnsubscribe returns the use case.
func NewUnsubscribe(store UnsubscribeStore, d Deps) *Unsubscribe {
	return &Unsubscribe{key: unsubscribeKey(d.Config.UnsubscribeSecret), members: d.MailMembers, set: NewSetConsent(store, d)}
}

// Run opts the token's member out.
func (u *Unsubscribe) Run(ctx context.Context, token string, source enum.MarketingConsentSource, meta Meta) error {
	userID, ok := u.key.verify(token)
	if !ok {
		return model.ErrInvalidUnsubscribeToken
	}
	if !ids.Valid(userID) {
		return nil
	}
	found, err := u.members.MailMembers(ctx, []string{userID})
	if err != nil {
		return err
	}
	if _, exists := found[userID]; !exists {
		return nil
	}
	_, err = u.set.Run(ctx, userID, false, source, meta)
	return err
}
