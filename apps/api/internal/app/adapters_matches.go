package app

import (
	"context"

	chatsport "api/module/chats/port"
	swipesport "api/module/swipes/port"
)

// matchesLate holds the reads of the modules matches is built before; modules.go sets each once
// it is built, and every call happens after startup (ENG-567: each is a batch call to a port).
type matchesLate struct {
	// swipes takes matches' Matcher (matches ↔ swipes).
	swipes *swipesport.MatchesReads
	// chats takes matches' conversation reads (matches ↔ chats).
	chats *chatsport.MatchesReads
}

// matchesSwipes gives matches the swipes reads (the reverse like, likes-you's likers).
type matchesSwipes struct{ late *matchesLate }

func (s matchesSwipes) Liked(ctx context.Context, swiperID, targetID string) (bool, bool, error) {
	return s.late.swipes.Liked(ctx, swiperID, targetID)
}

func (s matchesSwipes) Likers(ctx context.Context, viewerID string, exclude []string, limit int) ([]swipesport.Liker, error) {
	return s.late.swipes.Likers(ctx, viewerID, exclude, limit)
}

// matchesChats gives matches the conversation reads (a match's first message, MAT-61).
type matchesChats struct{ late *matchesLate }

func (c matchesChats) WithMessage(ctx context.Context, matchIDs []string) (map[string]bool, error) {
	return c.late.chats.WithMessage(ctx, matchIDs)
}
