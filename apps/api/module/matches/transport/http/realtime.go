package http

import (
	"context"
	"log/slog"
	"reflect"

	"github.com/danielgtaylor/huma/v2"

	"api/component/realtime"
	"api/module/matches/biz"
	"api/module/matches/model"
)

// MatchCreatedRealtime is the data of the match.created realtime event: the member who liked
// first sees "It's a match" in an open app.
type MatchCreatedRealtime struct {
	Match MatchModel `json:"match"`
}

// MatchRemovedRealtime is the data of match.removed: a match ended; no reason and no actor (MAT-31).
type MatchRemovedRealtime struct {
	MatchID string `json:"matchId"`
}

// MatchCreatedEvent is the realtime frame match.created (the matchCreated subscription).
type MatchCreatedEvent struct {
	Type string               `json:"type" enum:"match.created"`
	Data MatchCreatedRealtime `json:"data"`
}

// MatchRemovedEvent is the realtime frame match.removed (the matchRemoved subscription).
type MatchRemovedEvent struct {
	Type string               `json:"type" enum:"match.removed"`
	Data MatchRemovedRealtime `json:"data"`
}

// Announcer implements biz.Announcer on the realtime component: it maps the views to the frames
// documented on GET /v1/realtime.
type Announcer struct {
	rt  realtime.Sender
	log *slog.Logger
}

// NewAnnouncer returns the announcer.
func NewAnnouncer(rt realtime.Sender, log *slog.Logger) *Announcer {
	return &Announcer{rt: rt, log: log}
}

var _ biz.Announcer = (*Announcer)(nil)

// MatchCreated implements biz.Announcer.
func (a *Announcer) MatchCreated(ctx context.Context, userID string, m biz.MatchView) {
	a.send(ctx, userID, model.RealtimeCreated, MatchCreatedRealtime{Match: matchModelOf(m)})
}

// MatchRemoved implements biz.Announcer.
func (a *Announcer) MatchRemoved(ctx context.Context, userID, matchID string) {
	a.send(ctx, userID, model.RealtimeRemoved, MatchRemovedRealtime{MatchID: matchID})
}

// send is best effort: a member without an open app gets the push instead.
func (a *Announcer) send(ctx context.Context, userID, typ string, data any) {
	e, err := realtime.NewEnvelope(typ, data)
	if err == nil {
		err = a.rt.SendToUser(ctx, userID, e)
	}
	if err != nil {
		a.log.WarnContext(ctx, "match realtime not sent", "type", typ, "err", err)
	}
}

// documentRealtime adds the event schemas to the oneOf of GET /v1/realtime's 101 response.
func documentRealtime(api huma.API, events ...any) {
	doc := api.OpenAPI()
	item := doc.Paths["/v1/realtime"]
	if item == nil || item.Get == nil {
		return
	}
	resp := item.Get.Responses["101"]
	if resp == nil {
		return
	}
	if resp.Content == nil {
		resp.Content = map[string]*huma.MediaType{}
	}
	media := resp.Content["application/json"]
	if media == nil {
		media = &huma.MediaType{Schema: &huma.Schema{}}
		resp.Content["application/json"] = media
	}
	for _, e := range events {
		media.Schema.OneOf = append(media.Schema.OneOf, doc.Components.Schemas.Schema(reflect.TypeOf(e), true, ""))
	}
}
