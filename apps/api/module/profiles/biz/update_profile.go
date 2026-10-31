package biz

import (
	"context"
	"slices"
	"strings"
	"time"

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

// UpdateProfileStore is what the profile update needs from storage.
type UpdateProfileStore interface {
	MyProfileStore
	// SaveProfile upserts the given columns of the member's profile and, when prompts is not nil,
	// replaces the prompts with it, in one transaction.
	SaveProfile(ctx context.Context, userID string, cols map[string]any, prompts *[]model.ProfilePrompt, now time.Time) error
}

// UpdateProfile saves the given fields (PRO-30..37, PRO-80..83, PRO-140..142, DIS-82..90).
type UpdateProfile struct {
	store UpdateProfileStore
	d     Deps
	view  *MyProfile
}

// NewUpdateProfile returns the use case.
func NewUpdateProfile(store UpdateProfileStore, d Deps) *UpdateProfile {
	return &UpdateProfile{store: store, d: d, view: NewMyProfile(store, d)}
}

// Run saves the given fields and returns the profile. Nothing is stored when any field breaks a
// rule (PRO-74).
func (u *UpdateProfile) Run(ctx context.Context, userID string, in UpdateProfileInput) (MyProfileView, error) {
	if _, err := memberOf(ctx, u.d.Members, userID); err != nil {
		return MyProfileView{}, err
	}
	stored, err := u.store.Profile(ctx, userID)
	if err != nil {
		return MyProfileView{}, err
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
				return MyProfileView{}, model.InvalidField(t.field, t.max)
			}
			if rule := findContactInfo(*value); rule != "" {
				return MyProfileView{}, model.TextContactInfo(t.field, rule)
			}
		}
		cols[t.column] = value
	}

	if in.HeightCm.Set {
		if h := in.HeightCm.Value; h != nil && (*h < model.HeightMinCm || *h > model.HeightMaxCm) {
			return MyProfileView{}, model.InvalidField("heightCm", 0)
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
		if err := u.require(ctx, userID, enum.PaidFeatureHideAgeDistance); err != nil {
			return MyProfileView{}, err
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
		if err := u.require(ctx, userID, enum.PaidFeatureIncognito); err != nil {
			return MyProfileView{}, err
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
			return MyProfileView{}, err
		}
		cols["interests"] = pq.StringArray(keys)
	}

	var prompts *[]model.ProfilePrompt
	if in.Prompts.Set {
		list := []PromptInput{}
		if in.Prompts.Value != nil {
			list = *in.Prompts.Value
		}
		rows, err := u.checkPrompts(ctx, userID, list)
		if err != nil {
			return MyProfileView{}, err
		}
		prompts = &rows
	}

	if len(cols) > 0 || prompts != nil {
		if err := u.store.SaveProfile(ctx, userID, cols, prompts, u.d.Clock.Now()); err != nil {
			return MyProfileView{}, err
		}
	}
	return u.view.Run(ctx, userID)
}

func (u *UpdateProfile) require(ctx context.Context, userID string, feature enum.PaidFeature) error {
	ok, err := u.d.Entitlements.Has(ctx, userID, feature)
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
func (u *UpdateProfile) checkPrompts(ctx context.Context, userID string, in []PromptInput) ([]model.ProfilePrompt, error) {
	if len(in) > model.PromptAnswersMax {
		return nil, model.InvalidPrompt("")
	}
	current, err := u.store.Prompts(ctx, []string{userID})
	if err != nil {
		return nil, err
	}
	stored := map[string]bool{}
	for _, p := range current {
		stored[p.PromptKey] = true
	}
	seen := map[string]bool{}
	now := u.d.Clock.Now()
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
