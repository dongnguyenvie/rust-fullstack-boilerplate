// Package expo is the Expo push service sender (EXPO_ACCESS_TOKEN optional).
package expo

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"api/component/push"
)

const (
	endpoint  = "https://exp.host/--/api/v2/push/send"
	chunkSize = 100
)

// Sender posts to the Expo push API in chunks of 100.
type Sender struct {
	token  string
	client *http.Client
	url    string
}

var _ push.Sender = (*Sender)(nil)

// New returns an Expo sender; token may be empty.
func New(token string) *Sender {
	return &Sender{token: token, client: &http.Client{Timeout: 15 * time.Second}, url: endpoint}
}

type ticket struct {
	Status  string `json:"status"`
	ID      string `json:"id"`
	Message string `json:"message"`
	Details struct {
		Error string `json:"error"`
	} `json:"details"`
}

// Send implements push.Sender.
func (s *Sender) Send(ctx context.Context, msgs []push.Message) ([]push.Ticket, error) {
	out := make([]push.Ticket, 0, len(msgs))
	for start := 0; start < len(msgs); start += chunkSize {
		tickets, err := s.send(ctx, msgs[start:min(start+chunkSize, len(msgs))])
		if err != nil {
			return out, err
		}
		out = append(out, tickets...)
	}
	return out, nil
}

func (s *Sender) send(ctx context.Context, msgs []push.Message) ([]push.Ticket, error) {
	body, err := json.Marshal(msgs)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.url, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	if s.token != "" {
		req.Header.Set("Authorization", "Bearer "+s.token)
	}
	res, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("expo: %w", err)
	}
	defer func() { _ = res.Body.Close() }()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return nil, fmt.Errorf("expo: read: %w", err)
	}
	if res.StatusCode >= 300 {
		return nil, fmt.Errorf("expo: status %d: %s", res.StatusCode, raw)
	}
	var parsed struct {
		Data []ticket `json:"data"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return nil, fmt.Errorf("expo: decode: %w", err)
	}
	tickets := make([]push.Ticket, len(parsed.Data))
	for i, t := range parsed.Data {
		tickets[i] = push.Ticket{OK: t.Status == "ok", ID: t.ID, Error: t.Details.Error, Message: t.Message}
	}
	return tickets, nil
}
