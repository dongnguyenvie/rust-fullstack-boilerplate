package port

import "context"

// UsersReads answers the users module's admin member search, one query per call.
type UsersReads interface {
	// FlaggedAmong is the set of ids with an unresolved automatic flag.
	FlaggedAmong(ctx context.Context, ids []string) (map[string]bool, error)
	// OpenReportedAmong is the set of ids with an open report against them.
	OpenReportedAmong(ctx context.Context, ids []string) (map[string]bool, error)
}

// UsersReadsStore is the persistence of the reads.
type UsersReadsStore interface {
	// FlaggedAmong are the ids of ids with an unresolved flag.
	FlaggedAmong(ctx context.Context, ids []string) ([]string, error)
	// OpenReportedAmong are the ids of ids with an open report against them.
	OpenReportedAmong(ctx context.Context, ids []string) ([]string, error)
}

type usersReads struct{ store UsersReadsStore }

// NewUsersReads builds the reads on store.
func NewUsersReads(store UsersReadsStore) UsersReads { return usersReads{store: store} }

// FlaggedAmong implements UsersReads.
func (u usersReads) FlaggedAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return among(ids, func() ([]string, error) { return u.store.FlaggedAmong(ctx, ids) })
}

// OpenReportedAmong implements UsersReads.
func (u usersReads) OpenReportedAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return among(ids, func() ([]string, error) { return u.store.OpenReportedAmong(ctx, ids) })
}

// among is the set read by query; no ids is an empty set without a query.
func among(ids []string, query func() ([]string, error)) (map[string]bool, error) {
	out := map[string]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	found, err := query()
	for _, id := range found {
		out[id] = true
	}
	return out, err
}
