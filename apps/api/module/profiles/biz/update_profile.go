package biz

import (
	"context"
	"slices"
	"strings"

	"github.com/lib/pq"

	"api/common/ids"
	"api/internal/enum"
	"api/module/profiles/model"
)

// Optional is a field of a partial update: Set false leaves the stored value, Set with a nil
// Value clears it.
type Optional[T any] struct {
	Set   bool
	Value *T
}

// PromptInput is one prompt answer to save.
type PromptInput struct {
	Key    string
	Answer string
}

// UpdateProfileInput is a partial update of the member's own profile.
type UpdateProfileInput struct {
	Bio, JobTitle, Company, School Optional[string]
	HeightCm                       Optional[int]
	LookingFor                     Optional[enum.LookingFor]
	Interests                      Optional[[]string]
	ShowGender, ShowRecentlyActive *bool
	HideAge, HideDistance          *bool
	Incognito                      *bool
	Smoking                        Optional[enum.Smoking]
	Drinking                       Optional[enum.Drinking]
	Workout                        Optional[enum.Workout]
	Pets                           Optional[enum.Pets]
	Diet                           Optional[enum.Diet]
	Zodiac                         Optional[enum.Zodiac]
	Religion                       Optional[enum.Religion]
	Prompts                        Optional[[]PromptInput]
}

// UpdateProfile saves the given fields (PRO-30..37, PRO-80..83, PRO-140..142, DIS-82..90).
// Nothing is stored when any field breaks a rule (PRO-74).
func (s *Service) UpdateProfile(ctx context.Context, userID string, in UpdateProfileInput) (MyProfile, error) {
	if _, err := s.member(ctx, userID); err != nil {
		return MyProfile{}, err
	}
	stored, err := s.Store.Profile(ctx, userID)
	if err != nil {
		return MyProfile{}, err
	}
	cols := map[string]any{}

	texts := []struct {
		field, column string
		max           int
		v             Optional[string]
	}{
		{"bio", "bio", model.BioMax, in.Bio},
		{"jobTitle", "job_title", model.JobTitleMax, in.JobTitle},
		{"company", "company", model.CompanyMax, in.Company},
		{"school", "school", model.SchoolMax, in.School},
	}
	for _, t := range texts {
		if !t.v.Set {
			continue
		}
		value := cleanText(t.v.Value)
		if value != nil {
			if runeLen(*value) > t.max {
				return MyProfile{}, model.InvalidField(t.field, t.max)
			}
			if rule := findContactInfo(*value); rule != "" {
				return MyProfile{}, model.TextContactInfo(t.field, rule)
			}
		}
		cols[t.column] = value
	}

	if in.HeightCm.Set {
		if h := in.HeightCm.Value; h != nil && (*h < model.HeightMinCm || *h > model.HeightMaxCm) {
			return MyProfile{}, model.InvalidField("heightCm", 0)
		}
		cols["height_cm"] = in.HeightCm.Value
	}
	setEnum(cols, "looking_for", in.LookingFor)
	if in.ShowGender != nil {
		cols["show_gender"] = *in.ShowGender
	}
	if in.ShowRecentlyActive != nil {
		cols["show_recently_active"] = *in.ShowRecentlyActive
	}

	// DIS-85: turning a flag on is paid; turning it off, or re-sending a stored value, is free.
	turnsOn := (in.HideAge != nil && *in.HideAge && (stored == nil || !stored.HideAge)) ||
		(in.HideDistance != nil && *in.HideDistance && (stored == nil || !stored.HideDistance))
	if turnsOn {
		if err := s.require(ctx, userID, enum.PaidFeatureHideAgeDistance); err != nil {
			return MyProfile{}, err
		}
	}
	if in.HideAge != nil {
		cols["hide_age"] = *in.HideAge
	}
	if in.HideDistance != nil {
		cols["hide_distance"] = *in.HideDistance
	}
	// DIS-90: same rule for incognito.
	if in.Incognito != nil && *in.Incognito && (stored == nil || !stored.Incognito) {
		if err := s.require(ctx, userID, enum.PaidFeatureIncognito); err != nil {
			return MyProfile{}, err
		}
	}
	if in.Incognito != nil {
		cols["incognito"] = *in.Incognito
	}

	// PRO-83: values are checked by the schema; nil clears.
	setEnum(cols, "smoking", in.Smoking)
	setEnum(cols, "drinking", in.Drinking)
	setEnum(cols, "workout", in.Workout)
	setEnum(cols, "pets", in.Pets)
	setEnum(cols, "diet", in.Diet)
	setEnum(cols, "zodiac", in.Zodiac)
	setEnum(cols, "religion", in.Religion)

	if in.Interests.Set {
		keys, err := checkInterests(in.Interests.Value)
		if err != nil {
			return MyProfile{}, err
		}
		cols["interests"] = pq.StringArray(keys)
	}

	var prompts *[]model.ProfilePrompt
	if in.Prompts.Set {
		list := []PromptInput{}
		if in.Prompts.Value != nil {
			list = *in.Prompts.Value
		}
		rows, err := s.checkPrompts(ctx, userID, list)
		if err != nil {
			return MyProfile{}, err
		}
		prompts = &rows
	}

	if len(cols) > 0 || prompts != nil {
		if err := s.Store.SaveProfile(ctx, userID, cols, prompts, s.Clock.Now()); err != nil {
			return MyProfile{}, err
		}
	}
	return s.MyProfile(ctx, userID)
}

func (s *Service) require(ctx context.Context, userID string, feature enum.PaidFeature) error {
	ok, err := s.Entitlements.Has(ctx, userID, feature)
	if err != nil {
		return err
	}
	if !ok {
		return model.EntitlementRequired(string(feature))
	}
	return nil
}

func setEnum[T ~string](cols map[string]any, column string, v Optional[T]) {
	if !v.Set {
		return
	}
	if v.Value == nil {
		cols[column] = nil
		return
	}
	cols[column] = string(*v.Value)
}

// checkInterests trims, lower-cases and dedupes the keys; each must be in the catalog (PRO-37).
func checkInterests(in *[]string) ([]string, error) {
	keys := []string{}
	if in != nil {
		for _, k := range *in {
			k = strings.ToLower(strings.TrimSpace(k))
			if !slices.Contains(keys, k) {
				keys = append(keys, k)
			}
		}
	}
	var unknown []string
	for _, k := range keys {
		if !slices.Contains(model.Interests, k) {
			unknown = append(unknown, k)
		}
	}
	if len(unknown) > 0 {
		return nil, model.InvalidInterest(unknown)
	}
	if len(keys) > model.InterestsMax {
		return nil, model.InvalidInterest(nil)
	}
	return keys, nil
}

// checkPrompts is PRO-141, PRO-142: up to 3 distinct catalog keys, 1–150 characters each, the
// text rules applied. A retired key may stay on a profile that already answered it (PRO-140).
func (s *Service) checkPrompts(ctx context.Context, userID string, in []PromptInput) ([]model.ProfilePrompt, error) {
	if len(in) > model.PromptAnswersMax {
		return nil, model.InvalidPrompt("")
	}
	current, err := s.Store.Prompts(ctx, []string{userID})
	if err != nil {
		return nil, err
	}
	stored := map[string]bool{}
	for _, p := range current {
		stored[p.PromptKey] = true
	}
	seen := map[string]bool{}
	now := s.Clock.Now()
	out := make([]model.ProfilePrompt, 0, len(in))
	for i, item := range in {
		key := strings.TrimSpace(item.Key)
		if seen[key] || (!slices.Contains(model.ActivePrompts, key) && !stored[key]) {
			return nil, model.InvalidPrompt(key)
		}
		seen[key] = true
		field := "prompts." + itoa(i)
		answer := cleanText(&item.Answer)
		if answer != nil {
			a := doubleBreaks.ReplaceAllString(*answer, "\n")
			answer = &a
		}
		if answer == nil || runeLen(*answer) > model.PromptAnswerMax {
			return nil, model.InvalidField(field, model.PromptAnswerMax)
		}
		if rule := findContactInfo(*answer); rule != "" {
			return nil, model.TextContactInfo(field, rule)
		}
		out = append(out, model.ProfilePrompt{
			ID: ids.New(), UserID: userID, PromptKey: key, Answer: *answer, Position: i, CreatedAt: now, UpdatedAt: now,
		})
	}
	return out, nil
}
