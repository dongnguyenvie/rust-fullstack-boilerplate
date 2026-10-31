package model

import (
	"time"

	"api/internal/enum"
)

// DIS-12: deck page size (packages/core DECK_PAGE).
const (
	DeckPageDefault = 10
	DeckPageMax     = 40
)

// Deck rules (DIS-2..5, DIS-20..23).
const (
	// ActiveWithinDays is DIS-2: a candidate was active within this many days.
	ActiveWithinDays = 30
	// MaxDistanceKm is the cap of the viewer's own range (PRO-50, DISCOVERY_LIMITS.maxDistanceMaxKm).
	MaxDistanceKm = 160
	// WidenAgeYears: after the distance cap, the age range grows by this many years each side.
	WidenAgeYears = 2
	// AgeFloor and AgeOpenEnded bound ages (PRO-51: 80 means "80 and over").
	AgeFloor     = 18
	AgeOpenEnded = 80
	// PreviewDistanceKm is PRO-40: the own-card preview always reads "1 km away".
	PreviewDistanceKm = 1
	// ServedMax bounds the remembered served ids per viewer.
	ServedMax = 500
	// LikedYouFrontShare is the share of the viewer's likers that jump to the front.
	LikedYouFrontShare = 0.5
	// DistanceJitter: effective distance = km × (1 − J/2 … 1 + J/2).
	DistanceJitter = 0.4
	// ScanPageFactor and ScanPageMin size one page of the nearest-first candidate scan: the deck
	// reads ScanPageFactor x the rows it still ranks, at least ScanPageMin; Top Picks reads
	// TopPicksScanPage rows a page.
	ScanPageFactor   = 4
	ScanPageMin      = 40
	TopPicksScanPage = 1000
	// QueryRetries bounds how often one rung is re-queried when cards drop out (blocks).
	QueryRetries = 5
)

// WidenDistanceFactors are the auto-widen distance multipliers, each clamped to the cap.
var WidenDistanceFactors = []float64{1.5, 2, 3}

// DeckActiveBuckets are DIS-10's recency buckets after the boosts, most recent first: active
// within 24 h, then 7 days, then ActiveWithinDays.
var DeckActiveBuckets = []time.Duration{24 * time.Hour, 7 * 24 * time.Hour, ActiveWithinDays * 24 * time.Hour}

// ServedTTL is how long served card ids are remembered, so a refetch does not repeat unswiped cards.
const ServedTTL = 30 * time.Minute

// DIS-101, DIS-103 (BOOST_RULES).
const (
	BoostDuration = 30 * time.Minute
	// BoostPageShare of a page (rounded down, min 1) that boosted members may lead.
	BoostPageShare = 0.3
)

// DIS-120..126: Top Picks (TOP_PICKS and the DIS-122 weights).
const (
	TopPicksDailySize     = 10
	TopPicksTTL           = 26 * time.Hour
	TopPicksRefreshHour   = 4
	TopPicksTimeZone      = "Asia/Ho_Chi_Minh"
	TopPickCompletePhotos = 4
	TopPicksBatchSize     = 100
	// TopPicksOnDemandSlots sets computed inside requests at once; TopPicksOnDemandPages scan pages
	// (nearest first) an on-demand set reads. The daily batch reads every page.
	TopPicksOnDemandSlots = 2
	TopPicksOnDemandPages = 5
	TopPicksActiveDays    = 7
	TopPicksEmptyTTL      = time.Hour

	WeightCompleteness    = 0.25
	WeightVerified        = 0.2
	WeightActivity        = 0.2
	WeightSharedInterests = 0.25
	WeightLookingFor      = 0.1
)

// ServedKey is the cache key of the ids served to a viewer in the current pass (DIS-11).
func ServedKey(viewerID string) string { return "discovery:served:" + viewerID }

// ExploreServedKey is ServedKey per Explore theme (DIS-131).
func ExploreServedKey(viewerID, theme string) string {
	return "discovery:served:" + viewerID + ":explore:" + theme
}

// TopPicksEmptyKey marks an empty on-demand Top Picks result.
func TopPicksEmptyKey(viewerID string) string { return "discovery:top-picks:empty:" + viewerID }

// ExploreTheme is the extra filter of one Explore theme (DIS-130): every set condition must hold;
// inside InterestsAny / PetsAny one match is enough, and the two together are OR-ed.
type ExploreTheme struct {
	LookingFor      enum.LookingFor
	Verified        bool
	SharedInterests bool
	InterestsAny    []string
	PetsAny         []enum.Pets
}

// ExploreThemeKeys is the Explore catalog in display order (EXPLORE_THEME_KEYS).
var ExploreThemeKeys = []string{
	"long_term", "new_friends", "short_term", "verified", "shared_interests", "travel", "foodies",
	"music_lovers", "fitness", "creatives", "gamers", "pet_lovers",
}

// ExploreThemes is EXPLORE_THEMES of packages/core.
var ExploreThemes = map[string]ExploreTheme{
	"long_term":        {LookingFor: enum.LookingForLongTerm},
	"new_friends":      {LookingFor: enum.LookingForNewFriends},
	"short_term":       {LookingFor: enum.LookingForShortTerm},
	"verified":         {Verified: true},
	"shared_interests": {SharedInterests: true},
	"travel":           {InterestsAny: []string{"travel", "hiking", "camping", "beach"}},
	"foodies":          {InterestsAny: []string{"cooking", "coffee", "food", "wine"}},
	"music_lovers":     {InterestsAny: []string{"music", "concerts", "karaoke"}},
	"fitness":          {InterestsAny: []string{"gym", "running", "yoga", "football", "badminton", "swimming", "cycling"}},
	"creatives":        {InterestsAny: []string{"photography", "art", "writing", "fashion"}},
	"gamers":           {InterestsAny: []string{"gaming", "anime", "tech"}},
	"pet_lovers":       {InterestsAny: []string{"pets"}, PetsAny: []enum.Pets{enum.PetsDog, enum.PetsCat, enum.PetsDogAndCat}},
}

// PassportPlans are the tiers whose stored passport moves a member (DIS-115).
var PassportPlans = []string{
	string(enum.SubscriptionTierPlus), string(enum.SubscriptionTierGold), string(enum.SubscriptionTierPlatinum),
}
