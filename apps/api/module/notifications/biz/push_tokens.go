package biz

import (
	"context"
	"regexp"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/notifications/model"
)

type tokenStore interface {
	// ReplaceToken frees the token from another member or device, then upserts the row of
	// (member, device) with it.
	ReplaceToken(ctx context.Context, t model.PushToken) error
	DeleteToken(ctx context.Context, userID, token string) error
	// DeleteTokens drops the tokens of a member, of one device when deviceID is set.
	DeleteTokens(ctx context.Context, userID, deviceID string) error
	DeleteStaleTokens(ctx context.Context, cutoff time.Time) (int, error)
	ActiveTokens(ctx context.Context, userID string) ([]model.PushToken, error)
	DisableTokens(ctx context.Context, tokens []string, at time.Time) error
	UserLocale(ctx context.Context, userID string) (string, error)
}

var expoToken = regexp.MustCompile(`^(Exponent|Expo)PushToken\[[^\]]+\]$`)

// IsExpoToken reports an Expo push token.
func IsExpoToken(t string) bool { return expoToken.MatchString(t) }

// RegisterPushToken is NTF-7, NTF-8: one row per (member, device); a token seen on another member
// or device is reassigned.
func (s *Service) RegisterPushToken(ctx context.Context, userID, token, deviceID string, platform enum.DevicePlatform) error {
	if !IsExpoToken(token) {
		return model.ErrInvalidPushToken
	}
	locale, err := s.store.UserLocale(ctx, userID)
	if err != nil {
		return err
	}
	now := s.clock.Now()
	return s.store.ReplaceToken(ctx, model.PushToken{
		ID: ids.New(), UserID: userID, DeviceID: deviceID, Token: token, Platform: platform,
		Locale: model.NormalizeLocale(locale), CreatedAt: now, LastSeenAt: now,
	})
}

// UnregisterPushToken removes a token of the member.
func (s *Service) UnregisterPushToken(ctx context.Context, userID, token string) error {
	return s.store.DeleteToken(ctx, userID, token)
}

// PurgeStaleTokens is NTF-10: tokens not seen for 90 days go.
func (s *Service) PurgeStaleTokens(ctx context.Context) (int, error) {
	return s.store.DeleteStaleTokens(ctx, s.clock.Now().AddDate(0, 0, -model.TokenStaleDays))
}

// dropTokens is NTF-9 (sign-out, deletion); a failure is logged, never fatal.
func (s *Service) dropTokens(ctx context.Context, userID, deviceID string) {
	if err := s.store.DeleteTokens(ctx, userID, deviceID); err != nil {
		s.log.ErrorContext(ctx, "dropping push tokens failed", "user", userID, "err", err)
	}
}
