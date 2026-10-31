// Package video is the video call provider of the chats module behind biz.VideoProvider
// (CHA-104..106): LiveKit, and the stub for dev without one.
package video

import (
	"context"
	"log/slog"
	"strings"
	"time"

	"github.com/livekit/protocol/auth"
	"github.com/livekit/protocol/livekit"
	lksdk "github.com/livekit/server-sdk-go/v2"

	"api/module/chats/biz"
	"api/module/chats/model"
)

// LiveKit is CHA-104 (LiveKit Cloud or self-hosted): access tokens signed with the API secret,
// rooms managed through the RoomService.
type LiveKit struct {
	url, key, secret string
	rooms            *lksdk.RoomServiceClient
	log              *slog.Logger
}

var _ biz.VideoProvider = (*LiveKit)(nil)

// NewLiveKit returns the provider for a wss:// server URL and its API key and secret.
func NewLiveKit(url, apiKey, apiSecret string, log *slog.Logger) *LiveKit {
	host := strings.TrimSuffix(strings.Replace(strings.Replace(url, "wss://", "https://", 1), "ws://", "http://", 1), "/")
	return &LiveKit{url: url, key: apiKey, secret: apiSecret, rooms: lksdk.NewRoomServiceClient(host, apiKey, apiSecret), log: log}
}

// Name implements biz.VideoProvider.
func (*LiveKit) Name() string { return "livekit" }

func (l *LiveKit) roomCtx(ctx context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(ctx), 3*time.Second)
}

// CreateRoom implements biz.VideoProvider.
func (l *LiveKit) CreateRoom(ctx context.Context, room string) {
	c, cancel := l.roomCtx(ctx)
	defer cancel()
	if _, err := l.rooms.CreateRoom(c, &livekit.CreateRoomRequest{Name: room, MaxParticipants: 2, EmptyTimeout: 30}); err != nil {
		l.log.WarnContext(ctx, "chats: LiveKit CreateRoom failed", "room", room, "err", err)
	}
}

// CloseRoom implements biz.VideoProvider.
func (l *LiveKit) CloseRoom(ctx context.Context, room string) {
	c, cancel := l.roomCtx(ctx)
	defer cancel()
	if _, err := l.rooms.DeleteRoom(c, &livekit.DeleteRoomRequest{Room: room}); err != nil && !strings.Contains(err.Error(), "not_found") {
		l.log.WarnContext(ctx, "chats: LiveKit DeleteRoom failed", "room", room, "err", err)
	}
}

// Join implements biz.VideoProvider: camera and microphone, no data channel.
func (l *LiveKit) Join(_ context.Context, room, identity, displayName string) (biz.CallJoin, error) {
	grant := &auth.VideoGrant{RoomJoin: true, Room: room}
	grant.SetCanPublish(true)
	grant.SetCanSubscribe(true)
	grant.SetCanPublishData(false)
	grant.SetCanPublishSources([]livekit.TrackSource{livekit.TrackSource_CAMERA, livekit.TrackSource_MICROPHONE})
	token, err := auth.NewAccessToken(l.key, l.secret).SetVideoGrant(grant).SetIdentity(identity).SetName(displayName).
		SetValidFor(model.CallTokenTTL).ToJWT()
	if err != nil {
		return biz.CallJoin{}, err
	}
	u := l.url
	return biz.CallJoin{Provider: l.Name(), URL: &u, Token: token, Room: room, ExpiresAt: time.Now().UTC().Add(model.CallTokenTTL)}, nil
}

// Stub is CHA-106: dev without a provider; the clients run the flow with a local preview.
type Stub struct{}

var _ biz.VideoProvider = Stub{}

// Name implements biz.VideoProvider.
func (Stub) Name() string { return "stub" }

// CreateRoom implements biz.VideoProvider.
func (Stub) CreateRoom(context.Context, string) {}

// CloseRoom implements biz.VideoProvider.
func (Stub) CloseRoom(context.Context, string) {}

// Join implements biz.VideoProvider.
func (Stub) Join(_ context.Context, room, _, _ string) (biz.CallJoin, error) {
	return biz.CallJoin{Provider: "stub", Token: "stub", Room: room, ExpiresAt: time.Now().UTC().Add(model.CallTokenTTL)}, nil
}
