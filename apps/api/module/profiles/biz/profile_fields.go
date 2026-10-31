package biz

import (
	"strconv"

	"api/internal/enum"
	"api/module/profiles/model"
)

// PromptAnswer is one answered prompt; the question text comes from PROFILE_PROMPTS in core.
type PromptAnswer struct {
	Key    string
	Answer string
}

// Lifestyle is PRO-80; nil is "prefer not to say".
type Lifestyle struct {
	Smoking  *enum.Smoking
	Drinking *enum.Drinking
	Workout  *enum.Workout
	Pets     *enum.Pets
	Diet     *enum.Diet
	Zodiac   *enum.Zodiac
	Religion *enum.Religion
}

func toLifestyle(p *model.Profile) Lifestyle {
	if p == nil {
		return Lifestyle{}
	}
	return Lifestyle{
		Smoking: enumPtr[enum.Smoking](p.Smoking), Drinking: enumPtr[enum.Drinking](p.Drinking),
		Workout: enumPtr[enum.Workout](p.Workout), Pets: enumPtr[enum.Pets](p.Pets),
		Diet: enumPtr[enum.Diet](p.Diet), Zodiac: enumPtr[enum.Zodiac](p.Zodiac),
		Religion: enumPtr[enum.Religion](p.Religion),
	}
}

func toPrompts(rows []model.ProfilePrompt) []PromptAnswer {
	out := make([]PromptAnswer, 0, len(rows))
	for _, r := range rows {
		out = append(out, PromptAnswer{Key: r.PromptKey, Answer: r.Answer})
	}
	return out
}

func enumPtr[T ~string](v *string) *T {
	if v == nil {
		return nil
	}
	t := T(*v)
	return &t
}

func nonNil(v []string) []string {
	if v == nil {
		return []string{}
	}
	return v
}

func itoa(i int) string { return strconv.Itoa(i) }
