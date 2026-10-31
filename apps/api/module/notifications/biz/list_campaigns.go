package biz

import (
	"context"

	"api/common/apperror"
	"api/common/paging"
	"api/module/notifications/model"
)

// ListCampaignsStore is what listing campaigns needs from storage.
type ListCampaignsStore interface {
	// ListCampaigns returns campaigns newest first with an id below afterID (ids are time-ordered).
	ListCampaigns(ctx context.Context, afterID string, limit int) ([]model.Campaign, error)
	CampaignStats(ctx context.Context, ids []string) (map[string]model.CampaignStats, error)
}

// ListCampaigns is the keyset page for the admin console (ADM-34); ids are time-ordered, newest first.
type ListCampaigns struct{ store ListCampaignsStore }

// NewListCampaigns returns the use case.
func NewListCampaigns(store ListCampaignsStore, _ Deps) *ListCampaigns {
	return &ListCampaigns{store: store}
}

// Run returns one page.
func (u *ListCampaigns) Run(ctx context.Context, in paging.Input) (paging.Page[Campaign], error) {
	size := min(in.Size(), model.MaxPageSize)
	after := ""
	if in.After != "" {
		var cur struct {
			ID string
		}
		if err := paging.Decode(in.After, &cur); err != nil || cur.ID == "" {
			return paging.Page[Campaign]{}, apperror.BadRequest(apperror.CodeInvalidCursor, "")
		}
		after = cur.ID
	}
	rows, err := u.store.ListCampaigns(ctx, after, size+1)
	if err != nil {
		return paging.Page[Campaign]{}, err
	}
	cs := make([]Campaign, len(rows))
	idList := make([]string, len(rows))
	for i, r := range rows {
		cs[i], idList[i] = Campaign{Campaign: r}, r.ID
	}
	stats, err := u.store.CampaignStats(ctx, idList)
	if err != nil {
		return paging.Page[Campaign]{}, err
	}
	for i := range cs {
		cs[i].Stats = stats[cs[i].ID]
	}
	return paging.Build(cs, paging.Input{First: size, After: in.After}, func(c Campaign) any { return map[string]string{"id": c.ID} })
}
