package model

import "time"

// EndedReason is why a match ended (stored in ended_reason).
type EndedReason string

// EndedReason values.
const (
	EndedUnmatch EndedReason = "unmatch"
	EndedBlock   EndedReason = "block"
	EndedDeleted EndedReason = "deleted"
	EndedBanned  EndedReason = "banned"
	// EndedExpired is MAT-62: nobody wrote before expires_at.
	EndedExpired EndedReason = "expired"
)

// Page sizes and limits (matches.constants.ts, MATCH_WINDOW).
const (
	MatchesPageSize      = 30
	MatchesPageMax       = 50
	UnseenMatchesMax     = 50
	LikesYouPageSize     = 20
	LikesYouPageMax      = 50
	LikesYouPreviewCount = 10
	// LikersCap bounds one likes-you read; the count shown stops at 99+ anyway.
	LikersCap = 1000

	MatchWindow = 48 * time.Hour
	ExtendBy    = 24 * time.Hour
	// SweepBatch is MAT-62: the backstop sweep ends at most this many due matches per run.
	SweepBatch = 500
)
