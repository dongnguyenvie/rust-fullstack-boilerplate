package biz

import (
	"context"
	"encoding/json"
	"log/slog"

	"api/component/cache"
	"api/module/discovery/model"
)

// servedSet remembers the card ids served in the current pass (DIS-11), so a next page does not
// repeat unswiped cards. Best effort: a cache failure is logged and the deck goes on.
type servedSet struct {
	c   cache.Cache
	log *slog.Logger
}

func (s *servedSet) ids(ctx context.Context, key string) []string {
	raw, ok, err := s.c.Get(ctx, key)
	if err != nil {
		s.log.WarnContext(ctx, "served set unavailable", "err", err)
		return nil
	}
	var ids []string
	if !ok || json.Unmarshal(raw, &ids) != nil {
		return nil
	}
	return ids
}

func (s *servedSet) reset(ctx context.Context, key string) {
	if err := s.c.Delete(ctx, key); err != nil {
		s.log.WarnContext(ctx, "served set not reset", "err", err)
	}
}

func (s *servedSet) add(ctx context.Context, key string, ids []string) {
	if len(ids) == 0 {
		return
	}
	all := unique(s.ids(ctx, key), ids)
	if len(all) > model.ServedMax {
		all = all[len(all)-model.ServedMax:]
	}
	raw, err := json.Marshal(all)
	if err == nil {
		err = s.c.Set(ctx, key, raw, model.ServedTTL)
	}
	if err != nil {
		s.log.WarnContext(ctx, "served set not saved", "err", err)
	}
}
