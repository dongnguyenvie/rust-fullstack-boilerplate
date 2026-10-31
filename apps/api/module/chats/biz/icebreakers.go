package biz

import (
	"context"
	"regexp"
	"strings"
	"unicode/utf16"

	"api/module/chats/model"
)

// IcebreakerPerson is what the openers read about a member.
type IcebreakerPerson struct {
	FirstName *string
	Locale    *string
	Interests []string
	JobTitle  *string
	School    *string
}

type icebreakersStore interface {
	// IcebreakerPeople returns the name, locale and profile details of members.
	IcebreakerPeople(ctx context.Context, userIDs []string) (map[string]IcebreakerPerson, error)
}

// Icebreakers is CHA-50..54: 3 suggested openers, none once the conversation has a message.
func (s *Service) Icebreakers(ctx context.Context, userID, conversationID, locale string) ([]ChatIcebreaker, error) {
	a, err := s.access(ctx, userID, conversationID)
	if err != nil {
		return nil, err
	}
	if a.LastMessageID != nil {
		return []ChatIcebreaker{}, nil
	}
	people, err := s.store.IcebreakerPeople(ctx, []string{userID, a.Other.UserID})
	if err != nil {
		return nil, err
	}
	return suggest(a.ConversationID, userID, people[userID], people[a.Other.UserID], locale), nil
}

const (
	srcShared = iota
	srcDetail
	srcInterest
	srcGeneric
)

// suggest picks from the catalog and fills it with the pair's profiles (CHA-51..53). The order is
// stable per (conversation, viewer). Stores nothing.
func suggest(conversationID, viewerID string, mine, theirs IcebreakerPerson, locale string) []ChatIcebreaker {
	lang := pickLocale(locale, mine.Locale)
	values := map[string]string{"name": deref(theirs.FirstName), "jobTitle": deref(theirs.JobTitle), "school": deref(theirs.School)}
	myInterests := map[string]bool{}
	for _, i := range mine.Interests {
		myInterests[i] = true
	}
	random := seededRandom(conversationID + ":" + viewerID)

	pools := [4][]ChatIcebreaker{}
	for _, interest := range theirs.Interests {
		entry, ok := model.IcebreakerInterests[interest]
		if !ok {
			continue
		}
		shared := myInterests[interest]
		template := entry.Question.Get(lang)
		if shared {
			template = model.IcebreakerSharedPrefix.Get(lang) + " " + template
		}
		vals := map[string]string{"interest": entry.Label.Get(lang)}
		for k, v := range values {
			vals[k] = v
		}
		if text, ok := fillIcebreaker(template, vals); ok {
			src := srcInterest
			if shared {
				src = srcShared
			}
			pools[src] = append(pools[src], ChatIcebreaker{Key: "interest." + interest, Text: text})
		}
	}
	for _, d := range model.IcebreakerDetails {
		if text, ok := fillIcebreaker(d.Text.Get(lang), values); ok {
			pools[srcDetail] = append(pools[srcDetail], ChatIcebreaker{Key: d.Key, Text: text})
		}
	}
	for _, g := range model.IcebreakerGeneric {
		if text, ok := fillIcebreaker(g.Text.Get(lang), values); ok {
			pools[srcGeneric] = append(pools[srcGeneric], ChatIcebreaker{Key: g.Key, Text: text})
		}
	}
	for i := range pools {
		shuffle(pools[i], random)
	}

	// CHA-51: one shared interest and one detail first, then the rest in priority order.
	picked := []ChatIcebreaker{}
	interestBased := 0
	take := func(src int) bool {
		if len(picked) >= model.Icebreakers || len(pools[src]) == 0 {
			return false
		}
		isInterest := src == srcShared || src == srcInterest
		if isInterest && interestBased >= model.IcebreakersInterestMax {
			return false
		}
		picked = append(picked, pools[src][0])
		pools[src] = pools[src][1:]
		if isInterest {
			interestBased++
		}
		return true
	}
	take(srcShared)
	take(srcDetail)
	for _, src := range []int{srcShared, srcDetail, srcInterest, srcGeneric} {
		for take(src) {
		}
	}
	return picked
}

var placeholder = regexp.MustCompile(`\{(\w+)\}`)

// fillIcebreaker fills a template; false when a placeholder has no value.
func fillIcebreaker(template string, values map[string]string) (string, bool) {
	missing := false
	text := placeholder.ReplaceAllStringFunc(template, func(m string) string {
		v := strings.TrimSpace(values[m[1:len(m)-1]])
		if v == "" {
			missing = true
		}
		return v
	})
	return text, !missing
}

func pickLocale(locale string, fallback *string) string {
	if locale == "" && fallback != nil {
		locale = *fallback
	}
	if len(locale) >= 2 && strings.EqualFold(locale[:2], "vi") {
		return "vi"
	}
	return "en"
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// seededRandom is FNV-1a then mulberry32: a stable pseudo-random sequence per seed (CHA-53), the
// same sequence the former TypeScript service drew. The seed is hashed by UTF-16 code unit like JavaScript.
func seededRandom(seed string) func() float64 {
	h := uint32(0x811c9dc5)
	for _, u := range utf16.Encode([]rune(seed)) {
		h = (h ^ uint32(u)) * 0x01000193
	}
	a := h
	return func() float64 {
		a += 0x6d2b79f5
		t := a
		t = (t ^ (t >> 15)) * (t | 1)
		t ^= t + (t^(t>>7))*(t|61)
		return float64(t^(t>>14)) / 4294967296
	}
}

func shuffle(items []ChatIcebreaker, random func() float64) {
	for i := len(items) - 1; i > 0; i-- {
		j := int(random() * float64(i+1))
		items[i], items[j] = items[j], items[i]
	}
}
