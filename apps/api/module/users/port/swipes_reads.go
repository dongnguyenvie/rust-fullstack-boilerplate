package port

import (
	"context"

	"api/internal/enum"
)

// SwipeMember is what the swipes module reads of a member: whether they may swipe (DIS-1, DIS-24)
// and be swiped (DIS-26), and the zone their daily allowance resets in (DIS-40).
type SwipeMember struct {
	Status      enum.MemberStatus
	HasLocation bool
	TimeZone    string
	// Onboarded is a completed onboarding (onboarding_completed_at is set).
	Onboarded bool
}

// SwipesReads answers the swipes module's member reads, one query per call: the swiper or target
// row, who is ACTIVE among a member's sent likes (SUB-40) and who is a demo member, left out of
// the SWIPES metric (ADM-40).
type SwipesReads interface {
	// Member is nil for an unknown member.
	Member(ctx context.Context, userID string) (*SwipeMember, error)
	// ActiveAmong is the set of ids that are ACTIVE members (not deleted, suspended or banned).
	ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error)
	// DemoAmong is the set of ids that are demo members.
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}
