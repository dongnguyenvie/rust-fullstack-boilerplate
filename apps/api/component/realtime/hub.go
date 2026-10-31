package realtime

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/coder/websocket"

	"api/common/reqctx"
	"api/component/pubsub"
)

const (
	userTopic    = "realtime:user:"
	roomTopic    = "realtime:room:"
	pingEvery    = 30 * time.Second
	writeTimeout = 10 * time.Second
	sendBuffer   = 64
)

// frame is what travels on pubsub: an envelope for the client, or a join / leave instruction for
// the connections of a member.
type frame struct {
	Envelope *Envelope `json:"e,omitempty"`
	Join     string    `json:"join,omitempty"`
	Leave    string    `json:"leave,omitempty"`
}

// Hub is the WebSocket Sender: it serves connections and routes frames through pubsub.
type Hub struct {
	ps      pubsub.PubSub
	log     *slog.Logger
	origins []string

	mu     sync.Mutex
	conns  map[*conn]struct{}
	closed bool
	wg     sync.WaitGroup // one per served connection, for Close
}

var _ Sender = (*Hub)(nil)

// NewHub returns a hub; allowedOrigins are the CORS origins (full URLs) a browser may connect from.
func NewHub(ps pubsub.PubSub, log *slog.Logger, allowedOrigins []string) *Hub {
	hosts := make([]string, 0, len(allowedOrigins))
	for _, o := range allowedOrigins {
		if u, err := url.Parse(o); err == nil && u.Host != "" {
			hosts = append(hosts, u.Host)
		}
	}
	return &Hub{ps: ps, log: log, origins: hosts, conns: make(map[*conn]struct{})}
}

func (h *Hub) publish(ctx context.Context, topic string, f frame) error {
	raw, err := json.Marshal(f)
	if err != nil {
		return err
	}
	return h.ps.Publish(ctx, topic, raw)
}

// SendToUser implements Sender.
func (h *Hub) SendToUser(ctx context.Context, userID string, e Envelope) error {
	return h.publish(ctx, userTopic+userID, frame{Envelope: &e})
}

// SendToRoom implements Sender.
func (h *Hub) SendToRoom(ctx context.Context, room string, e Envelope) error {
	return h.publish(ctx, roomTopic+room, frame{Envelope: &e})
}

// Join implements Sender.
func (h *Hub) Join(ctx context.Context, userID, room string) error {
	return h.publish(ctx, userTopic+userID, frame{Join: room})
}

// Leave implements Sender.
func (h *Hub) Leave(ctx context.Context, userID, room string) error {
	return h.publish(ctx, userTopic+userID, frame{Leave: room})
}

// ServeHTTP upgrades a member-authenticated request (reqctx.MemberFrom) and serves it until the
// client leaves or the hub closes.
func (h *Hub) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	m, ok := reqctx.MemberFrom(r.Context())
	if !ok {
		http.Error(w, "unauthenticated", http.StatusUnauthorized)
		return
	}
	// The server's WriteTimeout and ReadTimeout (ENG-575) must not end a socket: clear the
	// connection's deadlines before the upgrade. A writer that cannot set them has none to clear.
	rc := http.NewResponseController(w)
	_ = rc.SetWriteDeadline(time.Time{})
	_ = rc.SetReadDeadline(time.Time{})
	// A browser offers Subprotocol with its token (ENG-37: never the query string); the server
	// selects Subprotocol, so the token is not echoed back.
	ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: h.origins, Subprotocols: []string{Subprotocol}})
	if err != nil {
		h.log.WarnContext(r.Context(), "realtime: accept failed", "err", err)
		return
	}
	// The request context ends when the handler returns; the connection lives on its own one.
	ctx, cancel := context.WithCancel(context.WithoutCancel(r.Context()))
	c := &conn{hub: h, ws: ws, userID: m.UserID, out: make(chan []byte, sendBuffer), rooms: map[string]pubsub.Subscription{}, cancel: cancel, away: make(chan struct{})}
	if !h.add(c) {
		cancel()
		_ = ws.Close(websocket.StatusGoingAway, goingAwayReason)
		return
	}
	defer h.remove(c)
	c.serve(ctx)
}

func (h *Hub) add(c *conn) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed {
		return false
	}
	h.conns[c] = struct{}{}
	h.wg.Add(1)
	return true
}

func (h *Hub) remove(c *conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.conns, c)
	h.wg.Done()
}

// goingAwayReason is the reason of the 1001 close frame on shutdown.
const goingAwayReason = "server shutting down"

// Close refuses new connections, closes every socket with 1001 going away (ENG-37) and waits for
// their close handshakes until ctx is done; then the sockets left are cut and ctx's error is
// returned. A second Close does nothing.
func (h *Hub) Close(ctx context.Context) error {
	h.mu.Lock()
	if h.closed {
		h.mu.Unlock()
		return nil
	}
	h.closed = true
	conns := make([]*conn, 0, len(h.conns))
	for c := range h.conns {
		conns = append(conns, c)
	}
	h.mu.Unlock()
	for _, c := range conns {
		c.goAway()
	}
	done := make(chan struct{})
	go func() {
		h.wg.Wait()
		close(done)
	}()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		for _, c := range conns {
			_ = c.ws.CloseNow() // already closed when its handshake ended: nothing to report
		}
		h.log.Warn("realtime: sockets cut at the shutdown deadline", "sockets", len(conns))
		return ctx.Err()
	}
}

// conn is one client connection.
type conn struct {
	hub    *Hub
	ws     *websocket.Conn
	userID string
	out    chan []byte
	cancel context.CancelFunc
	// away is closed by Hub.Close: serve sends 1001 and returns. Cancelling the ctx instead would cut
	// the socket without a close frame.
	away     chan struct{}
	awayOnce sync.Once

	mu    sync.Mutex
	rooms map[string]pubsub.Subscription
}

func (c *conn) goAway() { c.awayOnce.Do(func() { close(c.away) }) }

func (c *conn) serve(ctx context.Context) {
	defer c.cancel()
	// No client-to-server messages yet: reads are discarded, and ctx ends when the client closes.
	ctx = c.ws.CloseRead(ctx)

	sub, err := c.hub.ps.Subscribe(ctx, userTopic+c.userID)
	if err != nil {
		_ = c.ws.Close(websocket.StatusInternalError, "subscribe failed")
		return
	}
	go c.pump(ctx, sub)
	defer c.leaveAll()

	ping := time.NewTicker(pingEvery)
	defer ping.Stop()
	for {
		select {
		case <-c.away:
			// Waits for the client's close frame (bounded by the library, and by Hub.Close's deadline).
			_ = c.ws.Close(websocket.StatusGoingAway, goingAwayReason)
			return
		case <-ctx.Done():
			_ = c.ws.Close(websocket.StatusNormalClosure, "")
			return
		case msg := <-c.out:
			if err := c.write(ctx, msg); err != nil {
				return
			}
		case <-ping.C:
			pctx, cancel := context.WithTimeout(ctx, writeTimeout)
			err := c.ws.Ping(pctx)
			cancel()
			if err != nil {
				return
			}
		}
	}
}

func (c *conn) write(ctx context.Context, msg []byte) error {
	wctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return c.ws.Write(wctx, websocket.MessageText, msg)
}

// pump turns pubsub frames of one subscription into outgoing messages; it handles join / leave
// frames of the member topic.
func (c *conn) pump(ctx context.Context, sub pubsub.Subscription) {
	for msg := range sub.C() {
		var f frame
		if err := json.Unmarshal(msg.Payload, &f); err != nil {
			continue
		}
		switch {
		case f.Join != "":
			c.join(ctx, f.Join)
		case f.Leave != "":
			c.leave(f.Leave)
		case f.Envelope != nil:
			raw, err := json.Marshal(f.Envelope)
			if err != nil {
				continue
			}
			select {
			case c.out <- raw:
			default: // slow client: drop, like pubsub's at-most-once delivery
			}
		}
	}
}

func (c *conn) join(ctx context.Context, room string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if _, ok := c.rooms[room]; ok || ctx.Err() != nil {
		return
	}
	sub, err := c.hub.ps.Subscribe(ctx, roomTopic+room)
	if err != nil {
		if !errors.Is(err, context.Canceled) {
			c.hub.log.Warn("realtime: join failed", "room", room, "err", err)
		}
		return
	}
	c.rooms[room] = sub
	go c.pump(ctx, sub)
}

func (c *conn) leave(room string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if sub, ok := c.rooms[room]; ok {
		sub.Close()
		delete(c.rooms, room)
	}
}

func (c *conn) leaveAll() {
	c.mu.Lock()
	defer c.mu.Unlock()
	for room, sub := range c.rooms {
		sub.Close()
		delete(c.rooms, room)
	}
}
