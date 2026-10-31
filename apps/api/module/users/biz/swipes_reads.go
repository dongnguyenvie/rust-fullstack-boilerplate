package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// SwipesReadsStore is what the swipes reads need from storage.
type SwipesReadsStore interface {
	// FindUsers returns the users among ids (one query).
	FindUsers(ctx context.Context, ids []string) ([]model.User, error)
}

var _ port.SwipesReads = (*SwipesReads)(nil)

// SwipesReads answers the swipes module's member reads (DIS-1, DIS-26, SUB-40, ADM-40).
type SwipesReads struct {
	store   SwipesReadsStore
	matches *MatchesReads
}

// NewSwipesReads returns the reads.
func NewSwipesReads(store SwipesReadsStore, d Deps) *SwipesReads {
	return &SwipesReads{store: store, matches: NewMatchesReads(store, d)}
}

// Member implements port.SwipesReads.
func (u *SwipesReads) Member(ctx context.Context, userID string) (*port.SwipeMember, error) {
	rows, err := u.store.FindUsers(ctx, []string{userID})
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	m := rows[0]
	return &port.SwipeMember{
		Status: enum.MemberStatus(m.Status), HasLocation: m.Lat != nil && m.Lng != nil, TimeZone: m.TimeZone,
		Onboarded: m.OnboardingCompletedAt != nil,
	}, nil
}

// ActiveAmong implements port.SwipesReads.
func (u *SwipesReads) ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return u.matches.ActiveAmong(ctx, ids)
}

// DemoAmong implements port.SwipesReads.
func (u *SwipesReads) DemoAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return u.matches.DemoAmong(ctx, ids)
}
