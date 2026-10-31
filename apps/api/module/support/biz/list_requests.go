package biz

import (
	"context"

	"api/common/apperror"
	"api/common/paging"
	"api/internal/enum"
	"api/module/support/model"
)

// Groups of the admin queue: SAFETY first, then the rest.
const (
	GroupSafety = 0
	GroupRest   = 1
)

// ListFilter is the admin queue filter.
type ListFilter struct {
	Status   enum.SupportRequestStatus
	Category enum.SupportCategory
}

// ListRequestsStore is what ListRequests needs from storage.
type ListRequestsStore interface {
	// ListGroup returns up to limit requests of a group with id above afterID, oldest first.
	ListGroup(ctx context.Context, f ListFilter, group int, afterID string, limit int) ([]model.Request, error)
	Count(ctx context.Context, f ListFilter) (int, error)
}

type listRow struct {
	Group int
	Req   model.Request
}

type cursor struct {
	G  int    `json:"g"`
	ID string `json:"id"`
}

// Page is a page of the admin queue.
type Page struct {
	Rows       []Row
	PageInfo   paging.PageInfo
	TotalCount int
}

// ListRequests is the admin queue: SAFETY first, then oldest first, so the longest-waiting request of each
// group is on top. The cursor is the group and the id (UUID v7 ids are time-ordered).
type ListRequests struct {
	store ListRequestsStore
	d     Deps
}

// NewListRequests returns the use case.
func NewListRequests(store ListRequestsStore, d Deps) *ListRequests {
	return &ListRequests{store: store, d: d}
}

// Run returns a page of the queue.
func (u *ListRequests) Run(ctx context.Context, f ListFilter, in paging.Input) (Page, error) {
	size := in.Size()
	var after cursor
	hasAfter := in.After != ""
	if hasAfter {
		if err := paging.Decode(in.After, &after); err != nil || (after.G != GroupSafety && after.G != GroupRest) {
			return Page{}, apperror.BadRequest(apperror.CodeInvalidCursor, "")
		}
	}
	var rows []listRow
	if !hasAfter || after.G == GroupSafety {
		afterID := ""
		if hasAfter {
			afterID = after.ID
		}
		reqs, err := u.store.ListGroup(ctx, f, GroupSafety, afterID, size+1)
		if err != nil {
			return Page{}, err
		}
		for _, r := range reqs {
			rows = append(rows, listRow{GroupSafety, r})
		}
	}
	if len(rows) < size+1 {
		afterID := ""
		if hasAfter && after.G == GroupRest {
			afterID = after.ID
		}
		reqs, err := u.store.ListGroup(ctx, f, GroupRest, afterID, size+1-len(rows))
		if err != nil {
			return Page{}, err
		}
		for _, r := range reqs {
			rows = append(rows, listRow{GroupRest, r})
		}
	}
	total, err := u.store.Count(ctx, f)
	if err != nil {
		return Page{}, err
	}
	page, err := paging.Build(rows, in, func(r listRow) any { return cursor{G: r.Group, ID: r.Req.ID} })
	if err != nil {
		return Page{}, err
	}
	reqs := make([]model.Request, len(page.Data))
	for i, r := range page.Data {
		reqs[i] = r.Req
	}
	return Page{Rows: reader{u.d}.rows(ctx, reqs), PageInfo: page.PageInfo, TotalCount: total}, nil
}
