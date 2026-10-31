// Code mirrored from packages/core/src/enums/swipe.enum.ts; keep the values in sync.

package enum

// SwipeAction mirrors SwipeAction (packages/core enums/swipe.enum.ts).
//
// DIS-25: what a member does with a card.
type SwipeAction string

// SwipeAction values.
const (
	SwipeActionLike      SwipeAction = "LIKE"
	SwipeActionPass      SwipeAction = "PASS"
	SwipeActionSuperLike SwipeAction = "SUPER_LIKE"
)

// SwipeActionValues lists every SwipeAction.
var SwipeActionValues = []SwipeAction{SwipeActionLike, SwipeActionPass, SwipeActionSuperLike}

// BoostSource mirrors BoostSource (packages/core enums/swipe.enum.ts).
//
// DIS-102: where a spent Boost came from. `PACK` is spent from the purchased balance (SUB-44).
type BoostSource string

// BoostSource values.
const (
	BoostSourcePlan BoostSource = "PLAN"
	BoostSourcePack BoostSource = "PACK"
)

// BoostSourceValues lists every BoostSource.
var BoostSourceValues = []BoostSource{BoostSourcePlan, BoostSourcePack}
