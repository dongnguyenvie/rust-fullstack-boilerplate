package model

import "time"

// PRO-30..35: packages/core PROFILE_LIMITS (characters, cm).
const (
	BioMax       = 500
	JobTitleMax  = 50
	CompanyMax   = 50
	SchoolMax    = 80
	InterestsMax = 5
	HeightMinCm  = 120
	HeightMaxCm  = 220
)

// PRO-141: packages/core PROMPT_LIMITS.
const (
	PromptAnswersMax = 3
	PromptAnswerMax  = 150
)

// PRO-50..53: packages/core DISCOVERY_LIMITS.
const (
	MaxDistanceMinKm      = 2
	MaxDistanceMaxKm      = 160
	MaxDistanceDefaultKm  = 80
	DiscoveryAgeMin       = 18
	DiscoveryAgeMax       = 80
	AgeDefaultSpread      = 5
	WidenWhenEmptyDefault = true
)

// RecentlyActiveWindow is DIS-81: `recentlyActive` means a request within this window.
const RecentlyActiveWindow = 24 * time.Hour

// Interests is the fixed interest catalog (PRO-37, packages/core INTERESTS).
var Interests = []string{
	"travel", "hiking", "camping", "beach", "gym", "running", "yoga", "football", "badminton",
	"swimming", "cycling", "cooking", "coffee", "food", "wine", "music", "concerts", "karaoke",
	"movies", "anime", "reading", "writing", "photography", "art", "fashion", "gaming", "tech",
	"pets", "volunteering", "startups",
}

// ActivePrompts are the prompt keys the picker offers (PRO-140, packages/core PROFILE_PROMPTS
// without the retired ones). A retired key stays valid on a profile that already answered it.
var ActivePrompts = []string{
	"perfect_sunday", "simple_pleasures", "green_flag", "dealbreaker", "first_date", "two_truths",
	"unpopular_opinion", "geek_out", "best_travel", "go_to_karaoke", "comfort_food", "life_goal",
	"never_shut_up", "together_we", "love_language", "weirdly_attracted", "recent_discovery",
	"friends_say", "secret_talent", "looking_for_someone",
}

// Spotify rules (PRO-160..163).
const (
	SpotifyStateTTL         = 10 * time.Minute
	SpotifyTopArtistsStored = 10
	SpotifyTopArtistsShown  = 6
	SpotifyTopTracks        = 20
	SpotifySearchLimit      = 20
	// SpotifyRefreshAfter: the daily job re-reads top artists older than this.
	SpotifyRefreshAfter = 7 * 24 * time.Hour
	// SpotifyTokenSkew: refresh the access token this long before it expires.
	SpotifyTokenSkew = time.Minute
	// SpotifyRefreshBatch bounds one run of the refresh sweep (ENG-486).
	SpotifyRefreshBatch = 500
	// SpotifyMobileReturnURL is where the callback sends the mobile app back.
	SpotifyMobileReturnURL = "boilerplate://spotify"
)

// SpotifyScopes is the only scope asked for (PRO-160).
var SpotifyScopes = []string{"user-top-read"}
