package biz

import (
	"context"
	"errors"
	"time"

	"api/component/cache"
	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/model"
)

// ContactChangeStore is what the email and phone changes need from storage.
type ContactChangeStore interface {
	MyAccountStore
	// EmailTaken reports the address on another member's users row.
	EmailTaken(ctx context.Context, userID, email string) (bool, error)
	// UpdateUser sets columns (snake_case) and updated_at.
	UpdateUser(ctx context.Context, id string, fields map[string]any) error
	// InTx runs fn in a transaction (a savepoint inside one).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
}

// ErrConflict is returned by storage for a unique violation of the users row.
var ErrConflict = errors.New("users: unique violation")

// ContactChangeRequest is a pending change of email or phone.
type ContactChangeRequest struct {
	ResendAvailableAt time.Time
	ExpiresAt         time.Time
}

type pendingChange struct {
	ChallengeID string `json:"challengeId"`
	Value       string `json:"value"`
}

func emailChangeKey(userID string) string { return "email-change:" + userID }
func phoneChangeKey(userID string) string { return "phone-change:" + userID }

func chosenLocale(requested *enum.Locale, own string) enum.Locale {
	if requested != nil {
		return localeOf(string(*requested))
	}
	return localeOf(own)
}

// contactChange is the shared step of the four email / phone change use cases.
type contactChange struct {
	store ContactChangeStore
	d     Deps
}

func (c contactChange) pending() cache.Typed[pendingChange] {
	return cache.NewTyped[pendingChange](c.d.Cache, "")
}

// assertEmailAvailable: the address must not belong to another member or be banned (ACC-47, ACC-72).
func (c contactChange) assertEmailAvailable(ctx context.Context, userID, email string) error {
	banned, err := c.d.BanList.IsBanned(ctx, authport.BanListQuery{Email: canonicalEmail(email)})
	if err != nil {
		return err
	}
	if banned {
		return model.ErrAccountBanned
	}
	taken, err := c.d.Identities.EmailTaken(ctx, userID, email)
	if err != nil || taken {
		if err == nil {
			err = model.ErrIdentityInUse
		}
		return err
	}
	taken, err = c.store.EmailTaken(ctx, userID, email)
	if err != nil {
		return err
	}
	if taken {
		return model.ErrIdentityInUse
	}
	return nil
}

// assertPhoneAvailable: the number must not be banned or belong to another member (ACC-156, ACC-157).
func (c contactChange) assertPhoneAvailable(ctx context.Context, userID, phone string) error {
	banned, err := c.d.BanList.IsBanned(ctx, authport.BanListQuery{Phone: phone})
	if err != nil {
		return err
	}
	if banned {
		return model.ErrAccountBanned
	}
	taken, err := c.d.Identities.PhoneTaken(ctx, userID, phone)
	if err != nil {
		return err
	}
	if taken {
		return model.ErrIdentityInUse
	}
	return nil
}
