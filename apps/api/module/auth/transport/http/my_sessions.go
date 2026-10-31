package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/auth/biz"
)

// MemberSession is one signed-in device.
type MemberSession struct {
	ID         string              `json:"id"`
	DeviceID   string              `json:"deviceId"`
	DeviceName *string             `json:"deviceName"`
	Platform   enum.DevicePlatform `json:"platform"`
	LastUsedAt time.Time           `json:"lastUsedAt"`
	CreatedAt  time.Time           `json:"createdAt"`
	IsCurrent  bool                `json:"isCurrent"`
}

// MySessionsOutputBody lists the live sessions, most recently used first.
type MySessionsOutputBody struct {
	Sessions []MemberSession `json:"sessions"`
}

func (h *Handler) registerMySessions(api huma.API) {
	uc := biz.NewMySessions(h.Store, h.Deps)
	o := op("mySessions", http.MethodGet, "/auth/sessions", "My signed-in devices")
	o.Middlewares, o.Security = h.member(api, true), middleware.MemberSecurity
	huma.Register(api, o, func(ctx context.Context, _ *struct{}) (*httpx.Output[MySessionsOutputBody], error) {
		m, err := principal(ctx)
		if err != nil {
			return nil, err
		}
		rows, err := uc.Run(ctx, m.UserID, m.SessionID)
		if err != nil {
			return nil, err
		}
		out := MySessionsOutputBody{Sessions: make([]MemberSession, len(rows))}
		for i, r := range rows {
			out.Sessions[i] = MemberSession{
				ID: r.ID, DeviceID: r.DeviceID, DeviceName: r.DeviceName, Platform: enum.DevicePlatform(r.Platform),
				LastUsedAt: r.LastUsedAt, CreatedAt: r.CreatedAt, IsCurrent: r.IsCurrent,
			}
		}
		return httpx.Wrap(out, nil)
	})
}
