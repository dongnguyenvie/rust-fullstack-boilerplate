package model

import "time"

// DIS-30..33 (SWIPE_LIMITS) and SUB-40.
const (
	LikeWindow         = 12 * time.Hour
	SendsWindow        = 24 * time.Hour
	AntiBotSendsPerDay = 1000
	SentLikesDays      = 7
	SentLikesPageSize  = 20
	SentLikesPageMax   = 50
	// SentLikesCap bounds one sent-likes read.
	SentLikesCap = 500
)

// DeckExcludeCap bounds the swiped set discovery excludes from the deck (DIS-3): the most recent
// swipes, so the query never loads a member's whole history into an array.
const DeckExcludeCap = 5000
