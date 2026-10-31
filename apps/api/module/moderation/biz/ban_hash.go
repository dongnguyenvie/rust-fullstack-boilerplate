package biz

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/mail"
	"strings"

	"api/common/ids"
	"api/module/moderation/model"
)

// banHash is HMAC-SHA256(BAN_LIST_SECRET, value) in hex, the form of ACC-70 and of the under-18
// block.
func banHash(d Deps, value string) string {
	m := hmac.New(sha256.New, []byte(d.Config.BanListSecret))
	m.Write([]byte(value))
	return hex.EncodeToString(m.Sum(nil))
}

// canonicalEmail trims and lower-cases an address.
func canonicalEmail(e string) string {
	e = strings.TrimSpace(e)
	if a, err := mail.ParseAddress(e); err == nil {
		e = a.Address
	}
	return strings.ToLower(e)
}

// identityHashes are the ban-list hashes of a member's identities (MOD-20).
func identityHashes(ctx context.Context, d Deps, userID string) ([]IdentityValue, []string, error) {
	values, err := d.Accounts.IdentityValues(ctx, userID)
	if err != nil {
		return nil, nil, err
	}
	hashes := make([]string, len(values))
	for i, v := range values {
		val := v.Value
		if v.Kind == model.BanKindEmail {
			val = canonicalEmail(val)
		}
		hashes[i] = banHash(d, val)
	}
	return values, hashes, nil
}

// banRows are the ban-list rows a ban writes for a member's identities (MOD-20).
func banRows(ctx context.Context, d Deps, a model.Action) ([]model.BanEntry, error) {
	values, hashes, err := identityHashes(ctx, d, a.UserID)
	if err != nil {
		return nil, err
	}
	userID, actionID, now := a.UserID, a.ID, d.Clock.Now()
	rows := make([]model.BanEntry, len(values))
	for i, v := range values {
		rows[i] = model.BanEntry{ID: ids.New(), Kind: v.Kind, ValueHash: hashes[i], Reason: a.Reason, UserID: &userID, ActionID: &actionID, ActorID: a.ActorID, CreatedAt: now}
	}
	return rows, nil
}

// hashPrefix is what the console and the audit show of a hash.
func hashPrefix(hash string) string { return hash[:min(12, len(hash))] }
