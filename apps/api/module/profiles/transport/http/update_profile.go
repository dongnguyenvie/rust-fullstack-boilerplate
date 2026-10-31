package http

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/profiles/biz"
)

// ProfilePromptInput is one prompt answer; lengths, keys and contact info are checked by the API.
type ProfilePromptInput struct {
	Key    string `json:"key" maxLength:"64"`
	Answer string `json:"answer" maxLength:"1000"`
}

// UpdateProfileInput is a partial update: an omitted field stays as it is, null or an empty
// string clears it. Lengths, height and interest keys are checked by the API so the error
// carries the domain code; the schema only bounds the payload.
type UpdateProfileInput struct {
	Bio                *string              `json:"bio,omitempty" nullable:"true" maxLength:"2000"`
	JobTitle           *string              `json:"jobTitle,omitempty" nullable:"true" maxLength:"500"`
	Company            *string              `json:"company,omitempty" nullable:"true" maxLength:"500"`
	School             *string              `json:"school,omitempty" nullable:"true" maxLength:"500"`
	HeightCm           *int                 `json:"heightCm,omitempty" nullable:"true"`
	LookingFor         *enum.LookingFor     `json:"lookingFor,omitempty" nullable:"true" enum:"LONG_TERM,SHORT_TERM,NEW_FRIENDS,NOT_SURE"`
	Interests          []string             `json:"interests,omitempty" nullable:"true" maxItems:"20"`
	ShowGender         *bool                `json:"showGender,omitempty"`
	ShowRecentlyActive *bool                `json:"showRecentlyActive,omitempty" doc:"DIS-82"`
	HideAge            *bool                `json:"hideAge,omitempty" doc:"DIS-85: turning it on needs HIDE_AGE_DISTANCE (ENTITLEMENT_REQUIRED)"`
	HideDistance       *bool                `json:"hideDistance,omitempty"`
	Incognito          *bool                `json:"incognito,omitempty" doc:"DIS-90: turning it on needs INCOGNITO (ENTITLEMENT_REQUIRED)"`
	Smoking            *enum.Smoking        `json:"smoking,omitempty" nullable:"true" enum:"NEVER,SOCIALLY,REGULARLY,TRYING_TO_QUIT"`
	Drinking           *enum.Drinking       `json:"drinking,omitempty" nullable:"true" enum:"NEVER,SOBER,SOCIALLY,REGULARLY"`
	Workout            *enum.Workout        `json:"workout,omitempty" nullable:"true" enum:"NEVER,SOMETIMES,OFTEN,EVERY_DAY"`
	Pets               *enum.Pets           `json:"pets,omitempty" nullable:"true" enum:"DOG,CAT,DOG_AND_CAT,OTHER,NONE,WANT_ONE,ALLERGIC"`
	Diet               *enum.Diet           `json:"diet,omitempty" nullable:"true" enum:"OMNIVORE,VEGETARIAN,VEGAN,PESCATARIAN,HALAL,KOSHER,OTHER"`
	Zodiac             *enum.Zodiac         `json:"zodiac,omitempty" nullable:"true" enum:"ARIES,TAURUS,GEMINI,CANCER,LEO,VIRGO,LIBRA,SCORPIO,SAGITTARIUS,CAPRICORN,AQUARIUS,PISCES"`
	Religion           *enum.Religion       `json:"religion,omitempty" nullable:"true" enum:"AGNOSTIC,ATHEIST,BUDDHIST,CATHOLIC,CHRISTIAN,HINDU,MUSLIM,JEWISH,CAO_DAI,HOA_HAO,SPIRITUAL,OTHER"`
	Prompts            []ProfilePromptInput `json:"prompts,omitempty" nullable:"true" maxItems:"6" doc:"PRO-142: replaces the whole list in this order; [] or null clears"`
}

func (h *Handler) registerUpdateProfile(api huma.API) {
	uc := biz.NewUpdateProfile(h.Store, h.Deps)
	huma.Register(api, h.op(api, "updateProfile", http.MethodPatch, "/profile", "Partial update of the profile (PRO-30..37); text goes through the contact-info rules (PRO-70..74)"),
		func(ctx context.Context, in *struct {
			Body    UpdateProfileInput
			RawBody []byte
		}) (*httpx.Output[MyProfileOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID, toUpdate(in.Body, present(in.RawBody)))
			return httpx.Wrap(myProfileOutputOf(v), err)
		})
}

// present lists the top-level keys of a JSON object body, so a partial update can tell an
// omitted field (left alone) from null (cleared).
func present(raw []byte) map[string]bool {
	var m map[string]json.RawMessage
	_ = json.Unmarshal(raw, &m)
	out := make(map[string]bool, len(m))
	for k := range m {
		out[k] = true
	}
	return out
}

func optional[T any](keys map[string]bool, key string, v *T) biz.Optional[T] {
	return biz.Optional[T]{Set: keys[key], Value: v}
}

func toUpdate(b UpdateProfileInput, keys map[string]bool) biz.UpdateProfileInput {
	in := biz.UpdateProfileInput{
		Bio: optional(keys, "bio", b.Bio), JobTitle: optional(keys, "jobTitle", b.JobTitle),
		Company: optional(keys, "company", b.Company), School: optional(keys, "school", b.School),
		HeightCm: optional(keys, "heightCm", b.HeightCm), LookingFor: optional(keys, "lookingFor", b.LookingFor),
		ShowGender: b.ShowGender, ShowRecentlyActive: b.ShowRecentlyActive,
		HideAge: b.HideAge, HideDistance: b.HideDistance, Incognito: b.Incognito,
		Smoking: optional(keys, "smoking", b.Smoking), Drinking: optional(keys, "drinking", b.Drinking),
		Workout: optional(keys, "workout", b.Workout), Pets: optional(keys, "pets", b.Pets),
		Diet: optional(keys, "diet", b.Diet), Zodiac: optional(keys, "zodiac", b.Zodiac),
		Religion: optional(keys, "religion", b.Religion),
	}
	if keys["interests"] {
		in.Interests = biz.Optional[[]string]{Set: true, Value: &b.Interests}
	}
	if keys["prompts"] {
		list := make([]biz.PromptInput, 0, len(b.Prompts))
		for _, p := range b.Prompts {
			list = append(list, biz.PromptInput{Key: p.Key, Answer: p.Answer})
		}
		in.Prompts = biz.Optional[[]biz.PromptInput]{Set: true, Value: &list}
	}
	return in
}
