// Package biz holds the safety use cases, one file each: block, report with evidence, auto-hide,
// and the automatic flags (safety.md).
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
	AutoHiddenIDsStore
	ExportStore
	// gen:store
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Events        events.Publisher
	Limiter       ratelimit.Limiter
	Clock         clock.Clock
	Log           *slog.Logger
	Members       Members
	Snapshots     Snapshots
	Conversations Conversations
	Objects       Objects
}
