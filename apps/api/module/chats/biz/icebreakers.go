package biz

import (
	"context"
	"regexp"
	"strings"
	"unicode/utf16"

	"api/module/chats/model"
)

// ChatsProfile is what the openers read of a member's profile (CHA-51..53).
// TODO(BP-1.5): icebreakers go out with the profiles module.
type ChatsProfile struct {
	Interests []string
	JobTitle  *string
	School    *string
}

// ProfileDetails reads the profile details the openers use.
type ProfileDetails interface {
	ChatsProfiles(ctx context.Context, userIDs []string) (map[string]ChatsProfile, error)
}

// Icebreaker is a suggested opener for an empty conversation (CHA-50).
type Icebreaker struct {
	// Key is the template key, e.g. interest.coffee, detail.job, generic.week.
	Key  string
	Text string
}

// IcebreakerPerson is what the openers read about a member.
type IcebreakerPerson struct {
	FirstName *string
	Locale    *string
	Interests []string
	JobTitle  *string
	School    *string
}

// Icebreakers is CHA-50..54: 3 suggested openers, none once the conversation has a message.
type Icebreakers struct {
	reader reader
	d      Deps
}

// NewIcebreakers returns the use case.
func NewIcebreakers(store ReaderStore, d Deps) *Icebreakers {
	return &Icebreakers{reader: newReader(store, d), d: d}
}

// Run suggests the openers of the conversation in locale (the viewer's own by default).
func (u *Icebreakers) Run(ctx context.Context, userID, conversationID, locale string) ([]Icebreaker, error) {
	a, err := u.reader.access(ctx, userID, conversationID)
	if err != nil {
		return nil, err
	}
	if a.LastMessageID != nil {
		return []Icebreaker{}, nil
	}
	people, err := u.people(ctx, []string{userID, a.Other.UserID})
	if err != nil {
		return nil, err
	}
	return suggest(a.ConversationID, userID, people[userID], people[a.Other.UserID], locale), nil
}

// people are the name and locale (users) and profile details (profiles) of members.
func (u *Icebreakers) people(ctx context.Context, userIDs []string) (map[string]IcebreakerPerson, error) {
	members, err := u.d.Members.ChatMembers(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	profiles, err := u.d.ProfileDetails.ChatsProfiles(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	out := map[string]IcebreakerPerson{}
	for id, m := range members {
		locale := m.Locale
		p := IcebreakerPerson{FirstName: m.FirstName, Locale: &locale}
		if d, ok := profiles[id]; ok {
			p.Interests, p.JobTitle, p.School = d.Interests, d.JobTitle, d.School
		}
		out[id] = p
	}
	return out, nil
}

const (
	srcShared = iota
	srcDetail
	srcInterest
	srcGeneric
)

// suggest picks from the catalog and fills it with the pair's profiles (CHA-51..53). The order is
// stable per (conversation, viewer). Stores nothing.
func suggest(conversationID, viewerID string, mine, theirs IcebreakerPerson, locale string) []Icebreaker {
	lang := pickLocale(locale, mine.Locale)
	values := map[string]string{"name": deref(theirs.FirstName), "jobTitle": deref(theirs.JobTitle), "school": deref(theirs.School)}
	myInterests := map[string]bool{}
	for _, i := range mine.Interests {
		myInterests[i] = true
	}
	random := seededRandom(conversationID + ":" + viewerID)

	pools := [4][]Icebreaker{}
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
			pools[src] = append(pools[src], Icebreaker{Key: "interest." + interest, Text: text})
		}
	}
	for _, d := range model.IcebreakerDetails {
		if text, ok := fillIcebreaker(d.Text.Get(lang), values); ok {
			pools[srcDetail] = append(pools[srcDetail], Icebreaker{Key: d.Key, Text: text})
		}
	}
	for _, g := range model.IcebreakerGeneric {
		if text, ok := fillIcebreaker(g.Text.Get(lang), values); ok {
			pools[srcGeneric] = append(pools[srcGeneric], Icebreaker{Key: g.Key, Text: text})
		}
	}
	for i := range pools {
		shuffle(pools[i], random)
	}

	// CHA-51: one shared interest and one detail first, then the rest in priority order.
	picked := []Icebreaker{}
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

func shuffle(items []Icebreaker, random func() float64) {
	for i := len(items) - 1; i > 0; i-- {
		j := int(random() * float64(i+1))
		items[i], items[j] = items[j], items[i]
	}
}
