package biz

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"math/big"
	"strconv"
	"strings"
	"time"

	"api/common/apperror"
	"api/common/ids"
	"api/common/validate"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

func sha256Hex(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}

func otpChallengeKey(id string) string      { return "otp:ch:" + id }
func otpAttemptsKey(id string) string       { return "otp:att:" + id }
func otpBurnKey(id string) string           { return "otp:burn:" + id }
func otpActiveKey(subject string) string    { return "otp:active:" + sha256Hex(subject) }
func otpCooldownGate(subject string) string { return "otp:cd:" + sha256Hex(subject) }
func otpCooldownAt(subject string) string   { return "otp:cdat:" + sha256Hex(subject) }

// OtpLimit is one rate limit an OTP request consumes. AlertAt logs `sms_spike` once when the
// counter reaches it (ACC-154).
type OtpLimit struct {
	Key        string
	Rule       ratelimit.Rule
	AlertAt    int
	AlertLabel string
}

// otpKind is the channel a challenge's code went to (ACC-152): a verify call accepts only a
// challenge of its own kind, so a mailed code never signs in by phone or the reverse.
type otpKind string

const (
	otpKindEmail otpKind = "EMAIL"
	otpKindPhone otpKind = "PHONE"
)

// otpKindOf is the kind of a subject: an email address has an `@`, an E.164 number never does.
func otpKindOf(subject string) otpKind {
	if strings.Contains(subject, "@") {
		return otpKindEmail
	}
	return otpKindPhone
}

type storedChallenge struct {
	Subject string  `json:"email"`
	Kind    otpKind `json:"kind"`
	Hash    string  `json:"hash"`
}

func seconds(d time.Duration) int { return int(math.Ceil(d.Seconds())) }

// RequestEmailOtp mails a sign-in code (ACC-1..11).
func (s *Service) RequestEmailOtp(ctx context.Context, rawEmail string, locale enum.Locale, ip string) (port.OtpChallenge, error) {
	email := validate.NormalizeEmail(rawEmail)
	if !validate.Email(email) {
		return port.OtpChallenge{}, model.ErrInvalidEmail
	}
	limits := []OtpLimit{
		{Key: "otp-ip:" + sha256Hex(ip), Rule: ratelimit.Rule{Limit: model.OTPPerIPPerHour, Window: time.Hour}},
		{Key: "otp-email:" + sha256Hex(email), Rule: ratelimit.Rule{Limit: model.OTPPerEmailPerDay, Window: 24 * time.Hour}},
	}
	return s.issueOtp(ctx, email, limits, func(code string) error {
		return s.Mail.Send(ctx, "otp-code", email, map[string]any{
			"code": code, "expiresInMinutes": int(model.OTPTTL.Minutes()), "locale": string(otpLocale(locale)),
		})
	})
}

func otpLocale(l enum.Locale) enum.Locale {
	if l == enum.LocaleVi {
		return enum.LocaleVi
	}
	return enum.LocaleEn
}

// issueOtp creates a challenge for a subject (email or E.164): cooldown, the caller's limits, one
// open challenge per subject (ACC-8), then delivery.
func (s *Service) issueOtp(ctx context.Context, subject string, limits []OtpLimit, send func(code string) error) (port.OtpChallenge, error) {
	now := s.Clock.Now()
	if raw, ok, err := s.Cache.Get(ctx, otpCooldownAt(subject)); err != nil {
		return port.OtpChallenge{}, err
	} else if ok {
		if until, perr := strconv.ParseInt(string(raw), 10, 64); perr == nil && until > now.Unix() {
			return port.OtpChallenge{}, model.ErrOtpCooldown.WithExtra("retryAfterSeconds", until-now.Unix())
		}
	}
	for _, l := range limits {
		if err := s.consume(ctx, l); err != nil {
			return port.OtpChallenge{}, err
		}
	}
	n, err := s.Cache.Incr(ctx, otpCooldownGate(subject), model.OTPResendCooldown)
	if err != nil {
		return port.OtpChallenge{}, err
	}
	if n != 1 {
		return port.OtpChallenge{}, model.ErrOtpCooldown.WithExtra("retryAfterSeconds", seconds(model.OTPResendCooldown))
	}
	resendAt := now.Add(model.OTPResendCooldown)
	if err := s.Cache.Set(ctx, otpCooldownAt(subject), []byte(strconv.FormatInt(resendAt.Unix(), 10)), model.OTPResendCooldown); err != nil {
		return port.OtpChallenge{}, err
	}

	// ACC-8: a new code kills every earlier open challenge for the subject.
	if prev, ok, err := s.Cache.Get(ctx, otpActiveKey(subject)); err != nil {
		return port.OtpChallenge{}, err
	} else if ok {
		if err := s.Cache.Delete(ctx, otpChallengeKey(string(prev)), otpAttemptsKey(string(prev))); err != nil {
			return port.OtpChallenge{}, err
		}
	}

	id := ids.New()
	code, err := newCode()
	if err != nil {
		return port.OtpChallenge{}, err
	}
	hash, err := s.otpHash(id, code)
	if err != nil {
		return port.OtpChallenge{}, err
	}
	raw, err := json.Marshal(storedChallenge{Subject: subject, Kind: otpKindOf(subject), Hash: hash})
	if err != nil {
		return port.OtpChallenge{}, err
	}
	if err := s.Cache.Set(ctx, otpChallengeKey(id), raw, model.OTPTTL); err != nil {
		return port.OtpChallenge{}, err
	}
	if err := s.Cache.Set(ctx, otpActiveKey(subject), []byte(id), model.OTPTTL); err != nil {
		return port.OtpChallenge{}, err
	}
	if err := send(code); err != nil {
		return port.OtpChallenge{}, err
	}
	return port.OtpChallenge{ChallengeID: id, ResendAvailableAt: resendAt}, nil
}

// VerifyOtp checks the code and burns the challenge; it returns the verified subject. It is the
// port call of the users module's change and link flows, which bind the challenge id to the
// pending change of one kind, so it accepts either kind; sign-in uses verifyOtp with its kind.
func (s *Service) VerifyOtp(ctx context.Context, challengeID, code string) (string, error) {
	return s.verifyOtp(ctx, "", challengeID, code)
}

// verifyOtp is VerifyOtp for a challenge of one kind (ACC-152); a challenge of another kind, or
// one stored without a kind, is answered as unknown (OTP_EXPIRED). An empty kind accepts any.
func (s *Service) verifyOtp(ctx context.Context, kind otpKind, challengeID, code string) (string, error) {
	raw, ok, err := s.Cache.Get(ctx, otpChallengeKey(challengeID))
	if err != nil {
		return "", err
	}
	if !ok {
		return "", model.ErrOtpExpired
	}
	var stored storedChallenge
	if err := json.Unmarshal(raw, &stored); err != nil {
		return "", err
	}
	if kind != "" && stored.Kind != kind {
		return "", model.ErrOtpExpired
	}
	attempts, err := s.Cache.Incr(ctx, otpAttemptsKey(challengeID), model.OTPTTL)
	if err != nil {
		return "", err
	}
	if attempts > model.OTPMaxAttempts {
		return "", model.ErrOtpLocked
	}
	actual, err := s.otpHash(challengeID, strings.TrimSpace(code))
	if err != nil {
		return "", err
	}
	if !hmac.Equal([]byte(stored.Hash), []byte(actual)) {
		if attempts >= model.OTPMaxAttempts {
			if err := s.Cache.Delete(ctx, otpChallengeKey(challengeID)); err != nil {
				return "", err
			}
			return "", model.ErrOtpLocked
		}
		return "", model.ErrOtpInvalid.WithExtra("attemptsLeft", model.OTPMaxAttempts-attempts)
	}
	// The burn counter is 1 for exactly one caller, which makes the code single-use under concurrency.
	burned, err := s.Cache.Incr(ctx, otpBurnKey(challengeID), model.OTPTTL)
	if err != nil {
		return "", err
	}
	if burned != 1 {
		return "", model.ErrOtpExpired
	}
	if err := s.Cache.Delete(ctx, otpChallengeKey(challengeID), otpAttemptsKey(challengeID)); err != nil {
		return "", err
	}
	return stored.Subject, nil
}

// otpHash is HMAC-SHA256(AUTH_OTP_SECRET, challengeId + code), hex (ACC-5).
func (s *Service) otpHash(challengeID, code string) (string, error) {
	if s.Settings.OTPSecret == "" {
		return "", apperror.Internal(errors.New("AUTH_OTP_SECRET is not set"))
	}
	m := hmac.New(sha256.New, []byte(s.Settings.OTPSecret))
	m.Write([]byte(challengeID + code))
	return hex.EncodeToString(m.Sum(nil)), nil
}

func newCode() (string, error) {
	limit := big.NewInt(int64(math.Pow10(model.OTPCodeLength)))
	n, err := rand.Int(rand.Reader, limit)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%0*d", model.OTPCodeLength, n.Int64()), nil
}

func (s *Service) consume(ctx context.Context, l OtpLimit) error {
	res, err := s.Limiter.Allow(ctx, l.Key, l.Rule)
	if err != nil {
		// Fail open: a cache outage must not block sign-in.
		s.Log.WarnContext(ctx, "auth: rate limit unavailable", "err", err)
		return nil
	}
	if !res.Allowed {
		retry := seconds(res.RetryAfter)
		if retry <= 0 {
			retry = seconds(l.Rule.Window)
		}
		return model.ErrRateLimited.WithExtra("retryAfterSeconds", retry)
	}
	if l.AlertAt > 0 && l.Rule.Limit-res.Remaining == l.AlertAt {
		label := l.AlertLabel
		if label == "" {
			label = l.Key
		}
		s.Log.ErrorContext(ctx, fmt.Sprintf("sms_spike %s reached %d/%d in %ds", label, l.AlertAt, l.Rule.Limit, seconds(l.Rule.Window)))
	}
	return nil
}
