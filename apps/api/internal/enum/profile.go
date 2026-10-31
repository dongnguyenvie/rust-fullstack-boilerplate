// Code mirrored from packages/core/src/enums/profile.enum.ts; keep the values in sync.

package enum

// LookingFor mirrors LookingFor (packages/core enums/profile.enum.ts).
//
// PRO-36: what the member is looking for.
type LookingFor string

// LookingFor values.
const (
	LookingForLongTerm   LookingFor = "LONG_TERM"
	LookingForShortTerm  LookingFor = "SHORT_TERM"
	LookingForNewFriends LookingFor = "NEW_FRIENDS"
	LookingForNotSure    LookingFor = "NOT_SURE"
)

// LookingForValues lists every LookingFor.
var LookingForValues = []LookingFor{LookingForLongTerm, LookingForShortTerm, LookingForNewFriends, LookingForNotSure}

// Smoking mirrors Smoking (packages/core enums/profile.enum.ts).
//
// PRO-80: lifestyle fields. Every one is optional; `null` is "prefer not to say" (PRO-82).
type Smoking string

// Smoking values.
const (
	SmokingNever        Smoking = "NEVER"
	SmokingSocially     Smoking = "SOCIALLY"
	SmokingRegularly    Smoking = "REGULARLY"
	SmokingTryingToQuit Smoking = "TRYING_TO_QUIT"
)

// SmokingValues lists every Smoking.
var SmokingValues = []Smoking{SmokingNever, SmokingSocially, SmokingRegularly, SmokingTryingToQuit}

// Drinking mirrors Drinking (packages/core enums/profile.enum.ts).
type Drinking string

// Drinking values.
const (
	DrinkingNever     Drinking = "NEVER"
	DrinkingSober     Drinking = "SOBER"
	DrinkingSocially  Drinking = "SOCIALLY"
	DrinkingRegularly Drinking = "REGULARLY"
)

// DrinkingValues lists every Drinking.
var DrinkingValues = []Drinking{DrinkingNever, DrinkingSober, DrinkingSocially, DrinkingRegularly}

// Workout mirrors Workout (packages/core enums/profile.enum.ts).
type Workout string

// Workout values.
const (
	WorkoutNever     Workout = "NEVER"
	WorkoutSometimes Workout = "SOMETIMES"
	WorkoutOften     Workout = "OFTEN"
	WorkoutEveryDay  Workout = "EVERY_DAY"
)

// WorkoutValues lists every Workout.
var WorkoutValues = []Workout{WorkoutNever, WorkoutSometimes, WorkoutOften, WorkoutEveryDay}

// Pets mirrors Pets (packages/core enums/profile.enum.ts).
type Pets string

// Pets values.
const (
	PetsDog       Pets = "DOG"
	PetsCat       Pets = "CAT"
	PetsDogAndCat Pets = "DOG_AND_CAT"
	PetsOther     Pets = "OTHER"
	PetsNone      Pets = "NONE"
	PetsWantOne   Pets = "WANT_ONE"
	PetsAllergic  Pets = "ALLERGIC"
)

// PetsValues lists every Pets.
var PetsValues = []Pets{PetsDog, PetsCat, PetsDogAndCat, PetsOther, PetsNone, PetsWantOne, PetsAllergic}

// Diet mirrors Diet (packages/core enums/profile.enum.ts).
type Diet string

// Diet values.
const (
	DietOmnivore    Diet = "OMNIVORE"
	DietVegetarian  Diet = "VEGETARIAN"
	DietVegan       Diet = "VEGAN"
	DietPescatarian Diet = "PESCATARIAN"
	DietHalal       Diet = "HALAL"
	DietKosher      Diet = "KOSHER"
	DietOther       Diet = "OTHER"
)

// DietValues lists every Diet.
var DietValues = []Diet{DietOmnivore, DietVegetarian, DietVegan, DietPescatarian, DietHalal, DietKosher, DietOther}

// Zodiac mirrors Zodiac (packages/core enums/profile.enum.ts).
type Zodiac string

// Zodiac values.
const (
	ZodiacAries       Zodiac = "ARIES"
	ZodiacTaurus      Zodiac = "TAURUS"
	ZodiacGemini      Zodiac = "GEMINI"
	ZodiacCancer      Zodiac = "CANCER"
	ZodiacLeo         Zodiac = "LEO"
	ZodiacVirgo       Zodiac = "VIRGO"
	ZodiacLibra       Zodiac = "LIBRA"
	ZodiacScorpio     Zodiac = "SCORPIO"
	ZodiacSagittarius Zodiac = "SAGITTARIUS"
	ZodiacCapricorn   Zodiac = "CAPRICORN"
	ZodiacAquarius    Zodiac = "AQUARIUS"
	ZodiacPisces      Zodiac = "PISCES"
)

// ZodiacValues lists every Zodiac.
var ZodiacValues = []Zodiac{ZodiacAries, ZodiacTaurus, ZodiacGemini, ZodiacCancer, ZodiacLeo, ZodiacVirgo, ZodiacLibra, ZodiacScorpio, ZodiacSagittarius, ZodiacCapricorn, ZodiacAquarius, ZodiacPisces}

// Religion mirrors Religion (packages/core enums/profile.enum.ts).
type Religion string

// Religion values.
const (
	ReligionAgnostic  Religion = "AGNOSTIC"
	ReligionAtheist   Religion = "ATHEIST"
	ReligionBuddhist  Religion = "BUDDHIST"
	ReligionCatholic  Religion = "CATHOLIC"
	ReligionChristian Religion = "CHRISTIAN"
	ReligionHindu     Religion = "HINDU"
	ReligionMuslim    Religion = "MUSLIM"
	ReligionJewish    Religion = "JEWISH"
	ReligionCaoDai    Religion = "CAO_DAI"
	ReligionHoaHao    Religion = "HOA_HAO"
	ReligionSpiritual Religion = "SPIRITUAL"
	ReligionOther     Religion = "OTHER"
)

// ReligionValues lists every Religion.
var ReligionValues = []Religion{ReligionAgnostic, ReligionAtheist, ReligionBuddhist, ReligionCatholic, ReligionChristian, ReligionHindu, ReligionMuslim, ReligionJewish, ReligionCaoDai, ReligionHoaHao, ReligionSpiritual, ReligionOther}

// OAuthClient mirrors OAuthClient (packages/core enums/profile.enum.ts).
//
// PRO-160: where the callback sends the member back to.
type OAuthClient string

// OAuthClient values.
const (
	OAuthClientMobile OAuthClient = "MOBILE"
	OAuthClientWeb    OAuthClient = "WEB"
)

// OAuthClientValues lists every OAuthClient.
var OAuthClientValues = []OAuthClient{OAuthClientMobile, OAuthClientWeb}
