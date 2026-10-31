// Package biz is the matches module's use cases, one file each: creation on a mutual like
// (MAT-1..5), the reads (MAT-10..24), likes-you (MAT-25..28), unmatch and the shared ending
// (MAT-30..34) and expiring matches (MAT-60..65).
package biz

import (
	"context"
	"log/slog"

	"api/common/clock"
	"api/component/events"
	"api/component/observability"
	"api/component/queue"
)

// Store is the matches storage: every use case's store (storage.Store implements it).
type Store interface {
	CreateMatchStore
	ReaderStore
	EndMatchStore
	MatchesStore
	UnseenMatchesStore
	MarkMatchSeenStore
	ExtendMatchStore
	ExpireMatchStore
	OnMessageSentStore
	MatchStateStore
	PartnersStore
	AdminCountsStore
	ExportStore
	LikesYouStore
	// gen:store
}

// Announcer tells open apps about a match (match.created, match.removed, ENG-38); transport/http
// maps the views to the wire frames.
type Announcer interface {
	MatchCreated(ctx context.Context, userID string, m MatchView)
	MatchRemoved(ctx context.Context, userID, matchID string)
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock     clock.Clock
	Log       *slog.Logger
	Events    events.Publisher
	Jobs      queue.Enqueuer
	Analytics observability.Analytics
	Announce  Announcer

	Profiles      Profiles
	Blocks        Blocks
	Likes         Likes
	Likers        Likers
	ActiveMembers ActiveMembers
	DemoMembers   DemoMembers
	Entitlements  Entitlements
	Previews      LikePreviews
	Conversations Conversations
}
