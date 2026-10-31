package realtime

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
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

	// DefaultMaxSocketsPerMember caps the open sockets of one member (REALTIME_MAX_SOCKETS_PER_MEMBER).
	DefaultMaxSocketsPerMember = 10
)

// Close codes of ENG-37 (application range 4000..4999).
const (
	// CodeSessionEnded: sign-out, revocation, ban, suspension or an expired token. The client
	// refreshes its token or signs out; it never reconnects blindly.
	CodeSessionEnded websocket.StatusCode = 4001
	// CodeTooSlow: the client did not keep up and missed events; reconnect and refetch.
	CodeTooSlow websocket.StatusCode = 4008
	// CodeTooManySockets: the member already has the maximum number of sockets open.
	CodeTooManySockets websocket.StatusCode = 4029
)

// frame is what travels on pubsub: an envelope for the client, or a join / leave instruction for
// the connections of a member.
type frame struct {
	Envelope *Envelope `json:"e,omitempty"`
	Join     string    `json:"join,omitempty"`
	Leave    string    `json:"leave,omitempty"`
	// Close ends the member's connections with this code and reason.
	Close *closeFrame `json:"close,omitempty"`
	// Session, when set with Close, limits the close to the sockets of that session.
	Session string `json:"session,omitempty"`
}

type closeFrame struct {
	Code   int    `json:"code"`
	Reason string `json:"reason"`
}

// Hub is the WebSocket Sender: it serves connections and routes frames through pubsub.
type Hub struct {
	ps      pubsub.PubSub
	log     *slog.Logger
	origins []string
	// maxPerMember caps the sockets of one member on this process.
	maxPerMember int
	// recheck, when set, validates a socket's bearer token on every ping; false ends it with 4001.
	recheck func(ctx context.Context, token string) bool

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
	return &Hub{ps: ps, log: log, origins: hosts, maxPerMember: DefaultMaxSocketsPerMember, conns: make(map[*conn]struct{})}
}

// SetMaxSocketsPerMember sets the cap of open sockets per member on this process (4029 above it);
// n below 1 keeps the default.
func (h *Hub) SetMaxSocketsPerMember(n int) {
	if n < 1 {
		n = DefaultMaxSocketsPerMember
	}
	h.mu.Lock()
	h.maxPerMember = n
	h.mu.Unlock()
}

// SetRecheck sets the check run on every ping with the socket's bearer token: false means the
// session ended (revoked, banned, expired token) and the socket closes with 4001.
func (h *Hub) SetRecheck(f func(ctx context.Context, token string) bool) {
	h.mu.Lock()
	h.recheck = f
	h.mu.Unlock()
}

// CloseUser closes every socket of the member, on every process, with code and reason (ENG-37).
func (h *Hub) CloseUser(ctx context.Context, userID string, code websocket.StatusCode, reason string) error {
	return h.publish(ctx, userTopic+userID, frame{Close: &closeFrame{Code: int(code), Reason: reason}})
}

// CloseSession closes only the sockets of one session of the member, on every process (ENG-37);
// the member'"'"'s other sessions stay open.
func (h *Hub) CloseSession(ctx context.Context, userID, sessionID string, code websocket.StatusCode, reason string) error {
	return h.publish(ctx, userTopic+userID, frame{Close: &closeFrame{Code: int(code), Reason: reason}, Session: sessionID})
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
	c := &conn{hub: h, ws: ws, userID: m.UserID, sessionID: m.SessionID, token: bearerToken(r), out: make(chan []byte, sendBuffer), rooms: map[string]pubsub.Subscription{}, cancel: cancel, away: make(chan struct{}), kick: make(chan closeFrame, 1)}
	switch h.add(c) {
	case addClosed:
		cancel()
		_ = ws.Close(websocket.StatusGoingAway, goingAwayReason)
		return
	case addFull:
		cancel()
		_ = ws.Close(CodeTooManySockets, "too many sockets")
		return
	}
	defer h.remove(c)
	c.serve(ctx)
}

type addResult int

const (
	addOK addResult = iota
	addClosed
	addFull
)

func (h *Hub) add(c *conn) addResult {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed {
		return addClosed
	}
	open := 0
	for other := range h.conns {
		if other.userID == c.userID {
			open++
		}
	}
	if open >= h.maxPerMember {
		return addFull
	}
	h.conns[c] = struct{}{}
	h.wg.Add(1)
	return addOK
}

// bearerToken is the access token of an authenticated upgrade request (the module moves a
// subprotocol token into the header first).
func bearerToken(r *http.Request) string {
	const prefix = "bearer "
	h := r.Header.Get("Authorization")
	if len(h) <= len(prefix) || !strings.EqualFold(h[:len(prefix)], prefix) {
		return ""
	}
	return strings.TrimSpace(h[len(prefix):])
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
	// sessionID is the session behind the socket's token.
	sessionID string
	token     string
	out       chan []byte
	cancel    context.CancelFunc
	// kick asks serve to close the socket with a code (session ended, too slow); one is enough.
	kick chan closeFrame
	// away is closed by Hub.Close: serve sends 1001 and returns. Cancelling the ctx instead would cut
	// the socket without a close frame.
	away     chan struct{}
	awayOnce sync.Once

	mu    sync.Mutex
	rooms map[string]pubsub.Subscription
}

// closeWith asks serve to close the socket with code; the first request wins.
func (c *conn) closeWith(code websocket.StatusCode, reason string) {
	select {
	case c.kick <- closeFrame{Code: int(code), Reason: reason}:
	default:
	}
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
		case k := <-c.kick:
			_ = c.ws.Close(websocket.StatusCode(k.Code), k.Reason)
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
			if !c.stillValid(ctx) {
				_ = c.ws.Close(CodeSessionEnded, "session ended")
				return
			}
		}
	}
}

// stillValid re-checks the session behind the socket's token on each ping (ENG-37).
func (c *conn) stillValid(ctx context.Context) bool {
	c.hub.mu.Lock()
	f := c.hub.recheck
	c.hub.mu.Unlock()
	if f == nil || c.token == "" {
		return true
	}
	vctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return f(vctx, c.token)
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
		case f.Close != nil:
			if f.Session != "" && f.Session != c.sessionID {
				continue
			}
			c.closeWith(websocket.StatusCode(f.Close.Code), f.Close.Reason)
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
			default: // slow client: it missed an event, so close with 4008 and let it refetch
				c.closeWith(CodeTooSlow, "too slow")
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
