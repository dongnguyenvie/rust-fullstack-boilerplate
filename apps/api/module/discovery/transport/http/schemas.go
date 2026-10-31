package http

import (
	"time"

	"api/common/paging"
	"api/module/discovery/biz"
	profilesport "api/module/profiles/port"
)

// DeckCard is a deck card (DIS-13): the public profile and whether this member super liked the
// viewer (DIS-42).
type DeckCard struct {
	profilesport.PublicProfile
	SuperLikedYou bool `json:"superLikedYou"`
}

func deckCardOf(c biz.DeckCard) DeckCard {
	return DeckCard{PublicProfile: c.Profile, SuperLikedYou: c.SuperLikedYou}
}

func deckCardsOf(cards []biz.DeckCard) []DeckCard {
	out := make([]DeckCard, len(cards))
	for i, c := range cards {
		out[i] = deckCardOf(c)
	}
	return out
}

// DeckWidened says which of the viewer's own filters were stretched to fill the page (DIS-21).
type DeckWidened struct {
	Distance bool `json:"distance"`
	Age      bool `json:"age"`
}

// DeckPage is the body of discoveryDeck and exploreDeck.
type DeckPage struct {
	Cards    []DeckCard      `json:"cards"`
	PageInfo paging.PageInfo `json:"pageInfo" doc:"endCursor goes back as after; hasNextPage is false once the deck is exhausted"`
	Widened  *DeckWidened    `json:"widened"`
	// Exhausted: nothing more to show, even after widening (DIS-23).
	Exhausted bool `json:"exhausted" doc:"Nothing more to show, even after widening (DIS-23)"`
	Paused    bool `json:"paused" doc:"The viewer is paused: empty deck, no swiping (PRO-61)"`
}

func deckPageOf(p biz.DeckPage) DeckPage {
	out := DeckPage{Cards: deckCardsOf(p.Cards), PageInfo: p.PageInfo, Exhausted: p.Exhausted, Paused: p.Paused}
	if p.Widened != nil {
		out.Widened = &DeckWidened{Distance: p.Widened.Distance, Age: p.Widened.Age}
	}
	return out
}

// deckInput is the page of discoveryDeck and exploreDeck.
type deckInput struct {
	First int    `query:"first" minimum:"1" maximum:"40" default:"10" doc:"Cards per page (DIS-12)"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

// BoostRun is one spent Boost and how it went (DIS-104, DIS-105).
type BoostRun struct {
	ID       string    `json:"id"`
	StartsAt time.Time `json:"startsAt"`
	EndsAt   time.Time `json:"endsAt"`
	Views    int       `json:"views" doc:"About the number of people whose deck showed the owner while it ran"`
	Likes    int       `json:"likes" doc:"Likes and super likes received while it ran (still stored)"`
}

func boostRunOf(r *biz.BoostRun) *BoostRun {
	if r == nil {
		return nil
	}
	return &BoostRun{ID: r.ID, StartsAt: r.StartsAt, EndsAt: r.EndsAt, Views: r.Views, Likes: r.Likes}
}

// BoostStatus is DIS-105: the allowance, the running Boost and the summary still to show.
type BoostStatus struct {
	Remaining        int        `json:"remaining"`
	Balance          int        `json:"balance" doc:"SUB-44: purchased Boosts left; spent after the monthly allowance"`
	MonthlyAllowance int        `json:"monthlyAllowance"`
	ResetsAt         *time.Time `json:"resetsAt" doc:"Next local 1st of the month; null when the plan includes no Boosts"`
	Active           *BoostRun  `json:"active"`
	Summary          *BoostRun  `json:"summary" doc:"Latest ended Boost whose summary was not dismissed"`
}

// BoostBody is the body of the Boost operations.
type BoostBody struct {
	Boost BoostStatus `json:"boost"`
}

func boostBodyOf(s biz.BoostStatus) BoostBody {
	return BoostBody{Boost: BoostStatus{
		Remaining: s.Remaining, Balance: s.Balance, MonthlyAllowance: s.MonthlyAllowance, ResetsAt: s.ResetsAt,
		Active: boostRunOf(s.Active), Summary: boostRunOf(s.Summary),
	}}
}
