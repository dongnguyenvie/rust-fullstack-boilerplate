package http

import (
	"time"

	"api/module/matches/biz"
	profilesport "api/module/profiles/port"
)

// MatchModel is the MAT-10 "It's a match" payload and one row of the match list.
type MatchModel struct {
	ID          string                     `json:"id"`
	Other       profilesport.PublicProfile `json:"other"`
	CreatedAt   time.Time                  `json:"createdAt"`
	IsSuperLike bool                       `json:"isSuperLike" doc:"True if either swipe was a super like"`
	IsNew       bool                       `json:"isNew" doc:"MAT-12: the viewer has not seen this match yet"`
	ExpiresAt   *time.Time                 `json:"expiresAt" doc:"MAT-60: when the match ends unless someone writes; null = never expires"`
	CanExtend   bool                       `json:"canExtend" doc:"MAT-64: extendMatch would succeed now"`
}

func matchModelOf(v biz.MatchView) MatchModel {
	return MatchModel{
		ID: v.ID, Other: v.Other, CreatedAt: v.CreatedAt, IsSuperLike: v.IsSuperLike,
		IsNew: v.IsNew, ExpiresAt: v.ExpiresAt, CanExtend: v.CanExtend,
	}
}

func matchModelsOf(vs []biz.MatchView) []MatchModel {
	out := make([]MatchModel, len(vs))
	for i, v := range vs {
		out[i] = matchModelOf(v)
	}
	return out
}

// MatchBody is the body of match and extendMatch.
type MatchBody struct {
	Match MatchModel `json:"match"`
}

// MatchesOK is the body of a command that returns nothing.
type MatchesOK struct {
	OK bool `json:"ok"`
}

type matchPath struct {
	ID string `path:"id" format:"uuid"`
}
