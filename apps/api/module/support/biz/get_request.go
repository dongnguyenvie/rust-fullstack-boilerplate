package biz

import (
	"context"

	"api/module/support/model"
)

// GetRequestStore is what GetRequest needs from storage.
type GetRequestStore interface {
	Find(ctx context.Context, id string) (model.Request, bool, error)
}

// GetRequest is one request for the admin console.
type GetRequest struct {
	store GetRequestStore
	d     Deps
}

// NewGetRequest returns the use case.
func NewGetRequest(store GetRequestStore, d Deps) *GetRequest { return &GetRequest{store: store, d: d} }

// Run returns the request with its requester and screenshot URL.
func (u *GetRequest) Run(ctx context.Context, id string) (Row, error) {
	return loadRow(ctx, u.store, u.d, id)
}

// loadRow is the shared step of get and close: one request as a Row.
func loadRow(ctx context.Context, store GetRequestStore, d Deps, id string) (Row, error) {
	r, ok, err := store.Find(ctx, id)
	if err != nil {
		return Row{}, err
	}
	if !ok {
		return Row{}, model.ErrNotFound
	}
	return reader{d}.rows(ctx, []model.Request{r})[0], nil
}
