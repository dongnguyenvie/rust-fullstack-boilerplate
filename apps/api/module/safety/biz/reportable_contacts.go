package biz

import (
	"context"
	"time"

	"api/module/safety/model"
)

// Card is the public card of a member for a viewer (SAF-13).
type Card struct {
	UserID    string
	FirstName string
	// Photo is the read URL of the main photo, nil without one.
	Photo *string
}

// Cards is what safety asks of the profiles and photos modules for past contacts.
type Cards interface {
	// Cards are the cards of the members still shown (suspended, banned and deleted members are
	// absent), by user id; ReportableContacts drops the blocked pairs itself.
	Cards(ctx context.Context, viewerID string, userIDs []string) (map[string]Card, error)
}

// EndedMatch is a match that ended (SAF-13).
type EndedMatch struct {
	MatchID   string
	OtherID   string
	MatchedAt time.Time
	EndedAt   time.Time
}

// EndedMatches is what safety asks of the matches module for past contacts.
type EndedMatches interface {
	// EndedSince lists the viewer's matches that ended after since, newest end first.
	EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]EndedMatch, error)
}

// ReportableContact is a row of reportableContacts (SAF-13).
type ReportableContact struct {
	UserID    string
	MatchID   string
	FirstName string
	Photo     *string
	MatchedAt time.Time
	EndedAt   time.Time
}

// ReportableContacts lists the people the member matched with in the last 180 days, newest end
// first; members no longer visible and blocked pairs drop out.
type ReportableContacts struct {
	blocks *BlockReads
	d      Deps
}

// NewReportableContacts returns the use case.
func NewReportableContacts(blocks *BlockReads, d Deps) *ReportableContacts {
	return &ReportableContacts{blocks: blocks, d: d}
}

// Run lists the viewer's past contacts.
func (u *ReportableContacts) Run(ctx context.Context, viewerID string) ([]ReportableContact, error) {
	ended, err := u.d.EndedMatches.EndedSince(ctx, viewerID, u.d.Clock.Now().Add(-model.Rules.PastContactWindow), model.Rules.PastContactsMax)
	if err != nil {
		return nil, err
	}
	out := []ReportableContact{}
	if len(ended) == 0 {
		return out, nil
	}
	others := make([]string, len(ended))
	for i, m := range ended {
		others[i] = m.OtherID
	}
	blocked, err := u.blocks.BlockedAmong(ctx, viewerID, others)
	if err != nil {
		return nil, err
	}
	cards, err := u.d.Cards.Cards(ctx, viewerID, others)
	if err != nil {
		return nil, err
	}
	for _, m := range ended {
		card, ok := cards[m.OtherID]
		if !ok || blocked[m.OtherID] {
			continue
		}
		out = append(out, ReportableContact{
			UserID: card.UserID, MatchID: m.MatchID, FirstName: card.FirstName, Photo: card.Photo,
			MatchedAt: m.MatchedAt, EndedAt: m.EndedAt,
		})
	}
	return out, nil
}
