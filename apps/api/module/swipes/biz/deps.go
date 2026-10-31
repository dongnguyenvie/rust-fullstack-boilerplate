// Package biz is the swipes module's use cases, one file each: like, pass and super like
// (DIS-25..43), the allowances (DIS-30..41), rewind (DIS-50..55) and sent likes (SUB-40).
package biz

import (
	"log/slog"

	"api/common/clock"
	"api/component/events"
)

// Store is the swipes storage: every use case's store (storage.Store implements it).
type Store interface {
	SwipeStore
	RewindStore
	SwipeLimitsStore
	SentLikesStore
	DeckStore
	MetricsStore
	SectionStore
	OnUserPurgedStore
	ExportStore
	// gen:store
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock  clock.Clock
	Log    *slog.Logger
	Events events.Publisher

	Profiles     Profiles
	Blocks       Blocks
	Entitlements Entitlements
	Balances     Balances
	Guard        SwipeGuard
	Matcher      Matcher
	Members      Members
	DemoMembers  DemoMembers
	Photos       Photos
	Matches      PairMatches
}
