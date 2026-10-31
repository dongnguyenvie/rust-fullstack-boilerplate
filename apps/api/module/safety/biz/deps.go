// Package biz holds the safety use cases, one file each: block, report with evidence, auto-hide,
// the automatic flags, the swipe guard and contact blocking (safety.md).
package biz

import (
	"log/slog"

	"api/common/clock"
	"api/component/events"
	"api/component/ratelimit"
)

// Store is the safety storage: every use case's store (storage.Store implements it). InTx runs a
// function in one transaction (common/dbtx): every Store call, and every call to another module,
// made with the ctx it receives joins it.
type Store interface {
	BlockUserStore
	BlockReadsStore
	PurgeMemberStore
	ReportUserStore
	AutoHideStore
	RaiseFlagStore
	ResolveFlagStore
	SentAnywayStore
	PurgeSentAnywayStore
	CheckLikeRatioStore
	SwipeCheckStore
	AutoHiddenIDsStore
	ContactBlocksStore
	ContactIndexStore
	ContactExcludedStore
	SyncContactBlocksStore
	RemoveAllContactBlocksStore
	ExportStore
	// gen:store
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Events  events.Publisher
	Limiter ratelimit.Limiter
	Clock   clock.Clock
	Log     *slog.Logger
	// Pepper peppers contact-block hashes (CONTACT_BLOCK_PEPPER, SAF-49).
	Pepper string

	Members        Members
	MatchEnder     MatchEnder
	EndedMatches   EndedMatches
	Snapshots      Snapshots
	Cards          Cards
	IdentitySource IdentitySource
	Conversations  Conversations
	Objects        Objects
	Swipes         Swipes
}
