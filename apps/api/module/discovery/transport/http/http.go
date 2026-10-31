// Package http is the REST surface of the discovery module: the deck, Explore decks, Top Picks,
// the own-card preview and Boosts.
package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/middleware"
	"api/module/discovery/biz"
)

const tag = "discovery"

// Handler holds the use cases the operations call.
type Handler struct {
	Deck     *biz.Deck
	Boosts   *biz.Boosts
	TopPicks *biz.TopPicks
	Guards   *middleware.Guards
}

type output[T any] struct{ Body T }

func wrap[T any](v T, err error) (*output[T], error) {
	if err != nil {
		return nil, err
	}
	return &output[T]{Body: v}, nil
}

func member(ctx context.Context) (string, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return "", apperror.Unauthenticated("member sign-in required")
	}
	return m.UserID, nil
}

type deckInput struct {
	First int    `query:"first" minimum:"1" maximum:"40" default:"10" doc:"Cards per page (DIS-12)"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

type exploreInput struct {
	Theme string `path:"theme" maxLength:"64" doc:"An EXPLORE_THEMES key"`
	deckInput
}

// DismissBoostSummaryInput is the body of dismissBoostSummary.
type DismissBoostSummaryInput struct {
	ID string `json:"id" format:"uuid" doc:"The ended Boost whose summary was shown (boost.summary.id)"`
}

type dismissInput struct {
	Body DismissBoostSummaryInput
}

// MyCardPreview is the body of myCardPreview.
type MyCardPreview struct {
	Card biz.DeckCard `json:"card"`
}

// BoostBody is the body of the Boost operations.
type BoostBody struct {
	Boost biz.BoostStatus `json:"boost"`
}

func boost(s biz.BoostStatus, err error) (*output[BoostBody], error) {
	return wrap(BoostBody{Boost: s}, err)
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	auth := huma.Middlewares{h.Guards.MemberAuth(api)}
	op := func(id, method, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
			Security: middleware.MemberSecurity, Middlewares: auth,
		}
	}

	huma.Register(api, op("discoveryDeck", http.MethodGet, "/discovery/deck",
		"The next cards for the signed-in member (DIS-1..5)"),
		func(ctx context.Context, in *deckInput) (*output[biz.DeckPage], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.Deck.Deck(ctx, id, in.First, in.After))
		})

	huma.Register(api, op("exploreDeck", http.MethodGet, "/discovery/explore/{theme}",
		"An Explore deck: the deck with the theme's filter (DIS-131)"),
		func(ctx context.Context, in *exploreInput) (*output[biz.DeckPage], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.Deck.Explore(ctx, id, in.Theme, in.First, in.After))
		})

	huma.Register(api, op("topPicks", http.MethodGet, "/discovery/top-picks",
		"Today's Top Picks; the whole set with TOP_PICKS, else the first pick and blurred tiles (DIS-125)"),
		func(ctx context.Context, _ *struct{}) (*output[biz.TopPicksPage], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.TopPicks.Page(ctx, id))
		})

	huma.Register(api, op("myCardPreview", http.MethodGet, "/discovery/my-card",
		"My own card as other members see it in their deck (PRO-40)"),
		func(ctx context.Context, _ *struct{}) (*output[MyCardPreview], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			card, err := h.Deck.MyCardPreview(ctx, id)
			return wrap(MyCardPreview{Card: card}, err)
		})

	huma.Register(api, op("myBoost", http.MethodGet, "/discovery/boost",
		"Boosts left this month, the running Boost and the summary still to show (DIS-105)"),
		func(ctx context.Context, _ *struct{}) (*output[BoostBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return boost(h.Boosts.Status(ctx, id))
		})

	huma.Register(api, op("activateBoost", http.MethodPost, "/discovery/boost",
		"Start a 30-minute Boost from this month's allowance, then the purchased balance (DIS-101)"),
		func(ctx context.Context, _ *struct{}) (*output[BoostBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return boost(h.Boosts.Activate(ctx, id))
		})

	huma.Register(api, op("dismissBoostSummary", http.MethodPost, "/discovery/boost/dismiss-summary",
		"The member has seen an ended Boost's summary (DIS-105)"),
		func(ctx context.Context, in *dismissInput) (*output[BoostBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return boost(h.Boosts.DismissSummary(ctx, id, in.Body.ID))
		})

	// gen:operations
}
