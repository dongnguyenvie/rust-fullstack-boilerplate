package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/profiles/biz"
)

// MyProfileOutput is the body of the own-profile operations.
type MyProfileOutput struct {
	Profile biz.MyProfile `json:"profile"`
}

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

// DiscoverySettingsOutput is the body of the discovery settings operations.
type DiscoverySettingsOutput struct {
	Settings biz.DiscoverySettings `json:"settings"`
}

// UpdateDiscoverySettingsInput is a partial update of PRO-50..53; ranges are checked by the API
// (INVALID_AGE_RANGE, INVALID_DISTANCE).
type UpdateDiscoverySettingsInput struct {
	MaxDistanceKm  *int          `json:"maxDistanceKm,omitempty"`
	AgeMin         *int          `json:"ageMin,omitempty"`
	AgeMax         *int          `json:"ageMax,omitempty"`
	ShowGenders    []enum.Gender `json:"showGenders,omitempty" minItems:"1" maxItems:"3" uniqueItems:"true" enum:"WOMAN,MAN,NONBINARY"`
	WidenWhenEmpty *bool         `json:"widenWhenEmpty,omitempty"`
}

// ProfileOutput is the body of profile.
type ProfileOutput struct {
	Profile biz.PublicProfile `json:"profile"`
}

type profilePath struct {
	UserID string `path:"userId" format:"uuid"`
}

func (h *Handler) registerProfile(api huma.API) {
	huma.Register(api, h.op(api, "myProfile", get, "/profile", "The signed-in member's own profile"),
		func(ctx context.Context, _ *struct{}) (*output[MyProfileOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			p, err := h.Svc.MyProfile(ctx, userID)
			return wrap(MyProfileOutput{Profile: p}, err)
		})

	huma.Register(api, h.op(api, "updateProfile", patch, "/profile", "Partial update of the profile (PRO-30..37); text goes through the contact-info rules (PRO-70..74)"),
		func(ctx context.Context, in *struct {
			Body    UpdateProfileInput
			RawBody []byte
		}) (*output[MyProfileOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			p, err := h.Svc.UpdateProfile(ctx, userID, toUpdate(in.Body, present(in.RawBody)))
			return wrap(MyProfileOutput{Profile: p}, err)
		})

	huma.Register(api, h.op(api, "myDiscoverySettings", get, "/discovery-settings", "The member's discovery settings (PRO-50..53)"),
		func(ctx context.Context, _ *struct{}) (*output[DiscoverySettingsOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			s, err := h.Svc.MyDiscoverySettings(ctx, userID)
			return wrap(DiscoverySettingsOutput{Settings: s}, err)
		})

	huma.Register(api, h.op(api, "updateDiscoverySettings", patch, "/discovery-settings", "Partial update of the discovery settings (PRO-50..52)"),
		func(ctx context.Context, in *struct{ Body UpdateDiscoverySettingsInput }) (*output[DiscoverySettingsOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			s, err := h.Svc.UpdateDiscoverySettings(ctx, userID, biz.UpdateDiscoverySettingsInput{
				MaxDistanceKm: b.MaxDistanceKm, AgeMin: b.AgeMin, AgeMax: b.AgeMax, ShowGenders: b.ShowGenders, WidenWhenEmpty: b.WidenWhenEmpty,
			})
			return wrap(DiscoverySettingsOutput{Settings: s}, err)
		})

	huma.Register(api, h.op(api, "pauseProfile", post, "/profile/pause", "PRO-60..62: hidden from decks and likes-you; matches and chats keep working"),
		func(ctx context.Context, _ *struct{}) (*output[MyProfileOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			p, err := h.Svc.PauseProfile(ctx, userID)
			return wrap(MyProfileOutput{Profile: p}, err)
		})

	huma.Register(api, h.op(api, "resumeProfile", post, "/profile/resume", "PRO-63: back in decks at once"),
		func(ctx context.Context, _ *struct{}) (*output[MyProfileOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			p, err := h.Svc.ResumeProfile(ctx, userID)
			return wrap(MyProfileOutput{Profile: p}, err)
		})

	huma.Register(api, h.op(api, "profile", get, "/profiles/{userId}", "Another member's public profile; NOT_FOUND when inactive or a blocked pair (P2.1, P3.4)"),
		func(ctx context.Context, in *profilePath) (*output[ProfileOutput], error) {
			viewerID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			p, err := h.Svc.PublicProfile(ctx, viewerID, in.UserID)
			return wrap(ProfileOutput{Profile: p}, err)
		})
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
