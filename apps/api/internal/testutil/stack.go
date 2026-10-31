// Package testutil holds what the API tests share: the guard of the tests that need the throwaway
// stack (scripts/test-stack.sh), a small JSON HTTP client and the Mailpit reader.
package testutil

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"testing"
	"time"
)

// RequireStack skips the test unless HF_HTTP_TESTS=1 (set by `pnpm --filter api test:http`, which
// also exports the stack variables). Without it `go test ./...` stays a pure unit run.
func RequireStack(t *testing.T) {
	t.Helper()
	if os.Getenv("HF_HTTP_TESTS") != "1" {
		t.Skip("needs the test stack: pnpm --filter api test:http (HF_HTTP_TESTS=1)")
	}
}

// Resp is one HTTP answer.
type Resp struct {
	Status int
	Header http.Header
	Body   []byte
}

// JSON decodes the body into v.
func (r Resp) JSON(t testing.TB, v any) {
	t.Helper()
	if err := json.Unmarshal(r.Body, v); err != nil {
		t.Fatalf("body is not JSON (%d): %s", r.Status, r.Body)
	}
}

// Map decodes the body as an object.
func (r Resp) Map(t testing.TB) map[string]any {
	t.Helper()
	var m map[string]any
	r.JSON(t, &m)
	return m
}

// Problem is an application/problem+json body.
type Problem struct {
	Status int            `json:"status"`
	Code   string         `json:"code"`
	Title  string         `json:"title"`
	Detail string         `json:"detail"`
	Extra  map[string]any `json:"extra"`
}

// Problem decodes an error answer and checks its media type.
func (r Resp) Problem(t testing.TB) Problem {
	t.Helper()
	if ct := r.Header.Get("Content-Type"); !strings.HasPrefix(ct, "application/problem+json") {
		t.Fatalf("status %d content type %q is not problem+json: %s", r.Status, ct, r.Body)
	}
	var p Problem
	r.JSON(t, &p)
	return p
}

// Client calls the API under test.
type Client struct {
	Base string
	HTTP *http.Client
	// IP is sent as X-Forwarded-For so rate limits do not collide between tests.
	IP string
}

// NewClient returns a client for base.
func NewClient(base string) *Client {
	return &Client{Base: strings.TrimRight(base, "/"), HTTP: &http.Client{Timeout: 20 * time.Second}}
}

// Do sends a request; body is JSON-encoded unless nil, token is a bearer token unless empty.
func (c *Client) Do(t testing.TB, method, path, token string, body any) Resp {
	t.Helper()
	var rdr io.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		rdr = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(context.Background(), method, c.Base+path, rdr)
	if err != nil {
		t.Fatal(err)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if c.IP != "" {
		req.Header.Set("X-Forwarded-For", c.IP)
	}
	res, err := c.HTTP.Do(req)
	if err != nil {
		t.Fatalf("%s %s: %v", method, path, err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(res.Body)
	return Resp{Status: res.StatusCode, Header: res.Header, Body: raw}
}

// Get is Do with GET.
func (c *Client) Get(t testing.TB, path, token string) Resp { return c.Do(t, "GET", path, token, nil) }

// Post is Do with POST.
func (c *Client) Post(t testing.TB, path, token string, body any) Resp {
	return c.Do(t, "POST", path, token, body)
}

// Put is Do with PUT.
func (c *Client) Put(t testing.TB, path, token string, body any) Resp {
	return c.Do(t, "PUT", path, token, body)
}

// Patch is Do with PATCH.
func (c *Client) Patch(t testing.TB, path, token string, body any) Resp {
	return c.Do(t, "PATCH", path, token, body)
}

// Delete is Do with DELETE.
func (c *Client) Delete(t testing.TB, path, token string) Resp {
	return c.Do(t, "DELETE", path, token, nil)
}

var sixDigits = regexp.MustCompile(`\b(\d{6})\b`)

// MailpitCode waits for the latest mail to `to` in Mailpit (MAILPIT_API) and returns the 6-digit
// code in it.
func MailpitCode(t testing.TB, to string) string { t.Helper(); return MailpitCodeNth(t, to, 1) }

// MailpitCodeNth waits until at least n mails went to `to` and returns the code of the newest.
func MailpitCodeNth(t testing.TB, to string, n int) string {
	t.Helper()
	api := os.Getenv("MAILPIT_API")
	if api == "" {
		t.Fatal("MAILPIT_API is not set")
	}
	deadline := time.Now().Add(15 * time.Second)
	for time.Now().Before(deadline) {
		res, err := http.Get(api + "/api/v1/search?query=" + url.QueryEscape("to:"+to)) //nolint:gosec,noctx // test helper, fixed local URL
		if err == nil {
			var list struct {
				Messages []struct{ ID string } `json:"messages"`
			}
			_ = json.NewDecoder(res.Body).Decode(&list)
			_ = res.Body.Close()
			if len(list.Messages) >= n {
				msg, err := http.Get(fmt.Sprintf("%s/api/v1/message/%s", api, list.Messages[0].ID)) //nolint:gosec,noctx // test helper, fixed local URL
				if err == nil {
					var m struct{ Text, HTML string }
					_ = json.NewDecoder(msg.Body).Decode(&m)
					_ = msg.Body.Close()
					if c := sixDigits.FindStringSubmatch(m.Text + " " + m.HTML); c != nil {
						return c[1]
					}
				}
			}
		}
		time.Sleep(200 * time.Millisecond)
	}
	t.Fatalf("no mail with a code for %s in Mailpit", to)
	return ""
}
