package biz

import (
	"context"
	"errors"
	"time"

	"api/common/validate"
	"api/component/cache"
	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/model"
)

// ContactChangeRequest is a pending change of email or phone.
type ContactChangeRequest struct {
	ResendAvailableAt time.Time `json:"resendAvailableAt"`
	ExpiresAt         time.Time `json:"expiresAt"`
}

type pendingChange struct {
	ChallengeID string `json:"challengeId"`
	Value       string `json:"value"`
}

func emailChangeKey(userID string) string { return "email-change:" + userID }
func phoneChangeKey(userID string) string { return "phone-change:" + userID }

func (s *Service) pending() cache.Typed[pendingChange] {
	return cache.NewTyped[pendingChange](s.Cache, "")
}

func chosenLocale(requested *enum.Locale, own string) enum.Locale {
	if requested != nil {
		return localeOf(string(*requested))
	}
	return localeOf(own)
}

// RequestEmailChange sends a code to the new address (ACC-47 step 1; the OTP rules apply).
func (s *Service) RequestEmailChange(ctx context.Context, userID, rawEmail string, locale *enum.Locale, ip string) (ContactChangeRequest, error) {
	email := validate.NormalizeEmail(rawEmail)
	if !validate.Email(email) {
		return ContactChangeRequest{}, model.ErrInvalidEmail
	}
	u, err := s.member(ctx, userID)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := s.assertEmailAvailable(ctx, userID, email); err != nil {
		return ContactChangeRequest{}, err
	}
	c, err := s.Accounts.RequestEmailOtp(ctx, email, chosenLocale(locale, u.Locale), ip)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := s.pending().Set(ctx, emailChangeKey(userID), pendingChange{ChallengeID: c.ChallengeID, Value: email}, model.ContactChangeTTL); err != nil {
		return ContactChangeRequest{}, err
	}
	return ContactChangeRequest{ResendAvailableAt: c.ResendAvailableAt, ExpiresAt: s.Clock.Now().Add(model.ContactChangeTTL)}, nil
}

// ConfirmEmailChange replaces (or adds, ACC-48) the email identity, notifies the old address and
// returns the new one (ACC-47 step 2).
func (s *Service) ConfirmEmailChange(ctx context.Context, userID, code string) (string, error) {
	p, ok, err := s.pending().Get(ctx, emailChangeKey(userID))
	if err != nil {
		return "", err
	}
	if !ok {
		return "", model.ErrOtpExpired
	}
	email, err := s.Accounts.VerifyOtp(ctx, p.ChallengeID, code)
	if err != nil {
		return "", err
	}
	if err := s.assertEmailAvailable(ctx, userID, email); err != nil {
		return "", err
	}
	previous, locale, err := s.Store.SetEmailIdentity(ctx, userID, email, s.Clock.Now())
	if errors.Is(err, ErrConflict) {
		return "", model.ErrIdentityInUse
	}
	if err != nil {
		return "", err
	}
	if err := s.Cache.Delete(ctx, emailChangeKey(userID)); err != nil {
		s.Log.WarnContext(ctx, "users: pending email change not cleared", "err", err)
	}
	if previous != "" && previous != email && !isPlaceholderEmail(previous) {
		if err := s.Mail.Send(ctx, "email-changed-notice", previous, map[string]any{"locale": string(localeOf(locale))}); err != nil {
			s.Log.WarnContext(ctx, "email change notice failed", "userId", userID, "err", err)
		}
	}
	s.Log.InfoContext(ctx, "email_changed", "userId", userID)
	return email, nil
}

// RequestPhoneChange sends a code to the new number: links the first phone or changes it
// (ACC-157, ACC-158 step 1).
func (s *Service) RequestPhoneChange(ctx context.Context, userID, rawPhone, country string, locale *enum.Locale, ip string) (ContactChangeRequest, error) {
	u, err := s.member(ctx, userID)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	phone, err := s.Accounts.ParsePhone(rawPhone, country)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := s.assertPhoneAvailable(ctx, userID, phone.E164); err != nil {
		return ContactChangeRequest{}, err
	}
	c, err := s.Accounts.RequestPhoneOtp(ctx, phone, chosenLocale(locale, u.Locale), ip)
	if err != nil {
		return ContactChangeRequest{}, err
	}
	if err := s.pending().Set(ctx, phoneChangeKey(userID), pendingChange{ChallengeID: c.ChallengeID, Value: phone.E164}, model.ContactChangeTTL); err != nil {
		return ContactChangeRequest{}, err
	}
	return ContactChangeRequest{ResendAvailableAt: c.ResendAvailableAt, ExpiresAt: s.Clock.Now().Add(model.ContactChangeTTL)}, nil
}

// ConfirmPhoneChange adds or replaces the phone identity and returns the new E.164 number
// (ACC-157, ACC-158 step 2); the old number gets a notice.
func (s *Service) ConfirmPhoneChange(ctx context.Context, userID, code string) (string, error) {
	p, ok, err := s.pending().Get(ctx, phoneChangeKey(userID))
	if err != nil {
		return "", err
	}
	if !ok {
		return "", model.ErrOtpExpired
	}
	phone, err := s.Accounts.VerifyOtp(ctx, p.ChallengeID, code)
	if err != nil {
		return "", err
	}
	if err := s.assertPhoneAvailable(ctx, userID, phone); err != nil {
		return "", err
	}
	previous, locale, err := s.Store.SetPhoneIdentity(ctx, userID, phone, s.Clock.Now())
	if errors.Is(err, ErrConflict) {
		return "", model.ErrIdentityInUse
	}
	if err != nil {
		return "", err
	}
	if err := s.Cache.Delete(ctx, phoneChangeKey(userID)); err != nil {
		s.Log.WarnContext(ctx, "users: pending phone change not cleared", "err", err)
	}
	s.Log.InfoContext(ctx, "phone_changed", "userId", userID)
	if previous != "" && previous != phone {
		// Not awaited, so a slow gateway never delays the change.
		go s.Accounts.SendPhoneChangedNotice(context.WithoutCancel(ctx), previous, phone, localeOf(locale))
	}
	return phone, nil
}

// assertEmailAvailable: the address must not belong to another member or be banned (ACC-47, ACC-72).
func (s *Service) assertEmailAvailable(ctx context.Context, userID, email string) error {
	banned, err := s.BanList.IsBanned(ctx, authport.BanListQuery{Email: canonicalEmail(email)})
	if err != nil {
		return err
	}
	if banned {
		return model.ErrAccountBanned
	}
	taken, err := s.Store.EmailTaken(ctx, userID, email)
	if err != nil {
		return err
	}
	if taken {
		return model.ErrIdentityInUse
	}
	return nil
}

// assertPhoneAvailable: the number must not be banned or belong to another member (ACC-156, ACC-157).
func (s *Service) assertPhoneAvailable(ctx context.Context, userID, phone string) error {
	banned, err := s.BanList.IsBanned(ctx, authport.BanListQuery{Phone: phone})
	if err != nil {
		return err
	}
	if banned {
		return model.ErrAccountBanned
	}
	taken, err := s.Store.PhoneTaken(ctx, userID, phone)
	if err != nil {
		return err
	}
	if taken {
		return model.ErrIdentityInUse
	}
	return nil
}
