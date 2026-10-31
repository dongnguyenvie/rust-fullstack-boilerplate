package biz

import (
	"context"
	"regexp"

	"api/common/ids"
	"api/internal/enum"
	"api/module/notifications/model"
	usersport "api/module/users/port"
)

// MailMembers reads the members a registration, a campaign or a provider event is about (users).
type MailMembers interface {
	MailMembers(ctx context.Context, ids []string) (map[string]usersport.MailMember, error)
	MailMemberIDByEmail(ctx context.Context, email string) (string, bool, error)
	MailAudience(ctx context.Context, q usersport.MailAudienceQuery, afterID string, limit int) ([]usersport.MailAudienceMember, error)
}

// RegisterPushTokenStore is what registering a token needs from storage.
type RegisterPushTokenStore interface {
	// ReplaceToken frees the token from another member or device, then upserts the row of
	// (member, device) with it.
	ReplaceToken(ctx context.Context, t model.PushToken) error
}

var expoToken = regexp.MustCompile(`^(Exponent|Expo)PushToken\[[^\]]+\]$`)

// IsExpoToken reports an Expo push token.
func IsExpoToken(t string) bool { return expoToken.MatchString(t) }

// RegisterPushToken is NTF-7, NTF-8: one row per (member, device); a token seen on another member
// or device is reassigned.
type RegisterPushToken struct {
	store RegisterPushTokenStore
	d     Deps
}

// NewRegisterPushToken returns the use case.
func NewRegisterPushToken(store RegisterPushTokenStore, d Deps) *RegisterPushToken {
	return &RegisterPushToken{store: store, d: d}
}

// Run saves the token of the member's device.
func (u *RegisterPushToken) Run(ctx context.Context, userID, token, deviceID string, platform enum.DevicePlatform) error {
	if !IsExpoToken(token) {
		return model.ErrInvalidPushToken
	}
	members, err := u.d.MailMembers.MailMembers(ctx, []string{userID})
	if err != nil {
		return err
	}
	now := u.d.Clock.Now()
	return u.store.ReplaceToken(ctx, model.PushToken{
		ID: ids.New(), UserID: userID, DeviceID: deviceID, Token: token, Platform: platform,
		Locale: model.NormalizeLocale(members[userID].Locale), CreatedAt: now, LastSeenAt: now,
	})
}
