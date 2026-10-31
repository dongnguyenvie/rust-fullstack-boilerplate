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

type listStore interface {
	// ListGroup returns up to limit requests of a group with id above afterID, oldest first.
	ListGroup(ctx context.Context, f ListFilter, group int, afterID string, limit int) ([]model.Request, error)
	Count(ctx context.Context, f ListFilter) (int, error)
	Find(ctx context.Context, id string) (model.Request, bool, error)
	Members(ctx context.Context, userIDs []string) (map[string]model.Member, error)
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

// List is the admin queue: SAFETY first, then oldest first, so the longest-waiting request of each
// group is on top. The cursor is the group and the id (UUID v7 ids are time-ordered).
func (s *Service) List(ctx context.Context, f ListFilter, in paging.Input) (Page, error) {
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
		reqs, err := s.store.ListGroup(ctx, f, GroupSafety, afterID, size+1)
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
		reqs, err := s.store.ListGroup(ctx, f, GroupRest, afterID, size+1-len(rows))
		if err != nil {
			return Page{}, err
		}
		for _, r := range reqs {
			rows = append(rows, listRow{GroupRest, r})
		}
	}
	total, err := s.store.Count(ctx, f)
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
	return Page{Rows: s.rows(ctx, reqs), PageInfo: page.PageInfo, TotalCount: total}, nil
}

// Get is one request for the admin console.
func (s *Service) Get(ctx context.Context, id string) (Row, error) {
	r, ok, err := s.store.Find(ctx, id)
	if err != nil {
		return Row{}, err
	}
	if !ok {
		return Row{}, model.ErrNotFound
	}
	return s.rows(ctx, []model.Request{r})[0], nil
}

// rows adds the account of signed-in requesters and the signed screenshot URLs (QA-13).
func (s *Service) rows(ctx context.Context, reqs []model.Request) []Row {
	var userIDs []string
	for _, r := range reqs {
		if r.UserID != nil {
			userIDs = append(userIDs, *r.UserID)
		}
	}
	members := map[string]model.Member{}
	if len(userIDs) > 0 {
		if m, err := s.store.Members(ctx, userIDs); err == nil {
			members = m
		}
	}
	out := make([]Row, len(reqs))
	for i, r := range reqs {
		var m model.Member
		if r.UserID != nil {
			m = members[*r.UserID]
		}
		out[i] = s.row(ctx, r, m)
	}
	return out
}
