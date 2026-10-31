package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/discovery/biz"
	photosport "api/module/photos/port"
)

// TopPicksPage is DIS-125: today's Top Picks.
type TopPicksPage struct {
	Cards       []DeckCard               `json:"cards" doc:"Full cards in rank order: every remaining pick with TOP_PICKS, else at most the first one"`
	Locked      []photosport.LikePreview `json:"locked" doc:"Blurred tiles for the picks that are not cards (no id, name or age)"`
	Total       int                      `json:"total" doc:"Picks left in today's set"`
	Unlocked    bool                     `json:"unlocked" doc:"Holds TOP_PICKS (DIS-124)"`
	RefreshesAt time.Time                `json:"refreshesAt" doc:"Next daily refresh"`
	Paused      bool                     `json:"paused" doc:"The viewer is paused: no picks (PRO-61)"`
}

func topPicksPageOf(p biz.TopPicksPage) TopPicksPage {
	out := TopPicksPage{
		Cards: deckCardsOf(p.Cards), Locked: p.Locked, Total: p.Total, Unlocked: p.Unlocked,
		RefreshesAt: p.RefreshesAt, Paused: p.Paused,
	}
	if out.Locked == nil {
		out.Locked = []photosport.LikePreview{}
	}
	return out
}

func (h *Handler) registerTopPicks(api huma.API) {
	uc := biz.NewTopPicks(h.Store, h.Deps)
	huma.Register(api, h.memberOperation(api, "topPicks", http.MethodGet, "/discovery/top-picks",
		"Today's Top Picks; the whole set with TOP_PICKS, else the first pick and blurred tiles (DIS-125)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[TopPicksPage], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			p, err := uc.Run(ctx, id)
			return httpx.Wrap(topPicksPageOf(p), err)
		})
}
