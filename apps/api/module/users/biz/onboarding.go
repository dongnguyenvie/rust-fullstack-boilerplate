package biz

import (
	"context"
	"math"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"

	"api/internal/enum"
	"api/module/users/geocoding"
	"api/module/users/model"
)

// OnboardingInput is a partial save of the name, gender and who-to-meet steps (PRO-2); nil
// fields are left as they are.
type OnboardingInput struct {
	FirstName    *string
	Gender       *enum.Gender
	InterestedIn []enum.Gender
}

// UpdateOnboarding saves the given steps; also how they are edited later.
func (s *Service) UpdateOnboarding(ctx context.Context, userID string, in OnboardingInput) (MyAccount, error) {
	if _, err := s.member(ctx, userID); err != nil {
		return MyAccount{}, err
	}
	fields := map[string]any{}
	if in.FirstName != nil {
		name, err := cleanFirstName(*in.FirstName)
		if err != nil {
			return MyAccount{}, err
		}
		fields["first_name"] = name
	}
	if in.Gender != nil {
		fields["gender"] = string(*in.Gender)
	}
	if in.InterestedIn != nil {
		var unique []string
		for _, g := range in.InterestedIn {
			if !slices.Contains(unique, string(g)) {
				unique = append(unique, string(g))
			}
		}
		fields["interested_in"] = textArray(unique)
	}
	if len(fields) > 0 {
		if err := s.Store.UpdateUser(ctx, userID, fields); err != nil {
			return MyAccount{}, err
		}
	}
	return s.MyAccount(ctx, userID)
}

// TextArray is a Postgres text[] value; storage turns it into the driver type.
type TextArray []string

func textArray(v []string) TextArray {
	if v == nil {
		return TextArray{}
	}
	return TextArray(v)
}

var firstNamePattern = regexp.MustCompile(`^[\p{L}\p{M}][\p{L}\p{M} '-]*$`)

// cleanFirstName is PRO-3: 1–30 characters after trimming; letters, spaces, `-`, `'`; then the
// contact-info rules (PRO-70).
func cleanFirstName(raw string) (string, error) {
	name := norm.NFC.String(strings.Join(strings.Fields(raw), " "))
	n := utf8.RuneCountInString(name)
	if n < 1 || n > model.FirstNameMax || !firstNamePattern.MatchString(name) {
		return "", model.ErrInvalidFirstName
	}
	if hasSocialHandle(name) {
		return "", model.ErrTextContactInfo.WithExtra("field", "firstName").WithExtra("rule", "SOCIAL_HANDLE")
	}
	return name, nil
}

// socialWords are the PRO-73 platform words that, followed by `:`, `@` or `-` and a handle, count
// as a social handle.
var socialWords = []string{
	"instagram", "insta", "ig", "snapchat", "snap", "sc", "tiktok", "telegram", "tele", "zalo",
	"facebook", "fb", "whatsapp", "wa", "line", "kakao", "wechat",
}

var socialWordHandle = regexp.MustCompile(`(^|[^a-z0-9])(` + strings.Join(socialWords, "|") + `) ?[:@-] ?[a-z0-9._]+`)

// hasSocialHandle is the part of packages/core findContactInfo a valid first name can break:
// the pattern above leaves no digit, `@`, `.`, `:` or `/`, so only `<platform>-<handle>` remains.
func hasSocialHandle(text string) bool {
	var b strings.Builder
	for _, r := range norm.NFD.String(norm.NFKC.String(strings.ToLower(text))) {
		if unicode.Is(unicode.Mn, r) {
			continue
		}
		if r == 'đ' {
			r = 'd'
		}
		b.WriteRune(r)
	}
	return socialWordHandle.MatchString(strings.Join(strings.Fields(b.String()), " "))
}

// ageOn is the age in whole years at now, in UTC.
func ageOn(birthday, now time.Time) int {
	age := now.Year() - birthday.Year()
	if now.Month() < birthday.Month() || (now.Month() == birthday.Month() && now.Day() < birthday.Day()) {
		age--
	}
	return age
}

// ConfirmBirthday is PRO-4 / P1: one-time. Under 18 (or an identity still blocked) deletes the
// account at once and blocks its identities for 365 days.
func (s *Service) ConfirmBirthday(ctx context.Context, userID, birthday string) (MyAccount, error) {
	u, err := s.member(ctx, userID)
	if err != nil {
		return MyAccount{}, err
	}
	if u.BirthdayConfirmedAt != nil {
		return MyAccount{}, model.ErrBirthdayLocked
	}
	day, err := time.Parse(time.DateOnly, birthday)
	if err != nil {
		return MyAccount{}, model.ErrInvalidBirthday
	}
	now := s.Clock.Now()
	age := ageOn(day, now)
	if age < 0 || age > model.MaxMemberAge {
		return MyAccount{}, model.ErrInvalidBirthday
	}
	identities, err := s.Store.ListIdentities(ctx, userID)
	if err != nil {
		return MyAccount{}, err
	}
	blocked, err := s.isUnderageBlocked(ctx, identities)
	if err != nil {
		return MyAccount{}, err
	}
	if age < model.MinMemberAge || blocked {
		if err := s.deleteUnderage(ctx, userID, identities); err != nil {
			return MyAccount{}, err
		}
		return MyAccount{}, model.ErrUnderage
	}
	// The condition makes a concurrent second confirm a no-op instead of a change.
	ok, err := s.Store.ConfirmBirthday(ctx, userID, day, now)
	if err != nil {
		return MyAccount{}, err
	}
	if !ok {
		return MyAccount{}, model.ErrBirthdayLocked
	}
	return s.MyAccount(ctx, userID)
}

// LocationInput is the device position and its IANA zone (PRO-8, PRO-12).
type LocationInput struct {
	Lat      float64
	Lng      float64
	TimeZone string
}

func isTimeZone(tz string) bool {
	if tz == "" || tz == "Local" {
		return false
	}
	_, err := time.LoadLocation(tz)
	return err == nil
}

// UpdateLocation stores the coordinates as given (PRO-8, PRO-10). Updates closer together than
// USERS_LOCATION_MIN_INTERVAL_S are ignored unless the member moved more than 1 km.
func (s *Service) UpdateLocation(ctx context.Context, userID string, in LocationInput) (MyAccount, error) {
	if math.IsNaN(in.Lat) || math.IsNaN(in.Lng) || in.Lat < -90 || in.Lat > 90 || in.Lng < -180 || in.Lng > 180 {
		return MyAccount{}, model.ErrInvalidLocation
	}
	tz := ""
	if isTimeZone(in.TimeZone) {
		tz = in.TimeZone
	}
	u, err := s.member(ctx, userID)
	if err != nil {
		return MyAccount{}, err
	}
	now := s.Clock.Now()
	interval := s.Settings.LocationMinInterval
	if interval <= 0 {
		interval = model.LocationMinInterval
	}
	recent := u.LocationUpdatedAt != nil && u.Lat != nil && u.Lng != nil && now.Sub(*u.LocationUpdatedAt) < interval
	moved := !recent || geocoding.DistanceKm(*u.Lat, *u.Lng, in.Lat, in.Lng) > model.LocationThrottleBypassKm
	fields := map[string]any{}
	if moved {
		fields["lat"], fields["lng"], fields["location_updated_at"] = in.Lat, in.Lng, now
		if tz != "" {
			fields["time_zone"] = tz
		}
	} else if tz != "" && tz != u.TimeZone {
		fields["time_zone"] = tz
	}
	if len(fields) > 0 {
		if err := s.Store.UpdateUser(ctx, userID, fields); err != nil {
			return MyAccount{}, err
		}
	}
	return s.MyAccount(ctx, userID)
}

// CompleteOnboarding is PRO-9: every step done plus the current consent → ACTIVE.
func (s *Service) CompleteOnboarding(ctx context.Context, userID string) (MyAccount, error) {
	u, err := s.member(ctx, userID)
	if err != nil {
		return MyAccount{}, err
	}
	if u.OnboardingCompletedAt != nil {
		return s.MyAccount(ctx, userID)
	}
	status, err := s.onboardingStatus(ctx, u)
	if err != nil {
		return MyAccount{}, err
	}
	if status.NextStep != enum.OnboardingStepDone {
		return MyAccount{}, model.ErrOnboardingIncomplete.WithExtra("nextStep", status.NextStep)
	}
	has, err := s.Accounts.HasCurrentConsent(ctx, userID)
	if err != nil {
		return MyAccount{}, err
	}
	if !has {
		return MyAccount{}, model.ErrOnboardingIncomplete.WithExtra("consentRequired", true)
	}
	now := s.Clock.Now()
	var done bool
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if done, err = s.Store.CompleteOnboarding(ctx, userID, now); err != nil || !done {
			return err
		}
		return s.Events.Publish(ctx, model.TopicOnboarded, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return MyAccount{}, err
	}
	if done {
		photos, err := s.Photos.CountActive(ctx, userID)
		if err != nil {
			s.Log.WarnContext(ctx, "users: photo count for analytics", "err", err)
		}
		s.Analytics.Capture(userID, "onboarding_completed", map[string]any{
			"photo_count": photos, "seconds_since_sign_up": max(0, int(math.Round(now.Sub(u.CreatedAt).Seconds()))),
		})
	}
	return s.MyAccount(ctx, userID)
}

// UpdateLocale sets the UI and email language.
func (s *Service) UpdateLocale(ctx context.Context, userID string, locale enum.Locale) (MyAccount, error) {
	if _, err := s.member(ctx, userID); err != nil {
		return MyAccount{}, err
	}
	if err := s.Store.UpdateUser(ctx, userID, map[string]any{"locale": string(locale)}); err != nil {
		return MyAccount{}, err
	}
	return s.MyAccount(ctx, userID)
}
