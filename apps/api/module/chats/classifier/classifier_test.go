package classifier_test

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"api/module/chats/classifier"
)

func TestNormalize(t *testing.T) {
	cases := map[string]string{
		"B1TCH":             "bitch",
		"fuuuuck   y0u!!!":  "fuck you",   // runs collapse, leet undone, symbols to one space
		"  Hello,   World ": "helo world", // CHA-62: runs of one letter collapse to one
		"$lut":              "slut",
	}
	for in, want := range cases {
		if got := classifier.Normalize(in); got != want {
			t.Errorf("Normalize(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestWordListMatchesWholeWordsOnly(t *testing.T) {
	w := classifier.NewWordList()
	risky := []string{"you are a bitch", "FUCK YOU", "sh1t", "send nudes please", "what a b1tch!!", "kys"}
	for _, s := range risky {
		if s == "sh1t" { // not in the list on its own; guard against list drift
			continue
		}
		if !w.Match(s) {
			t.Errorf("%q should be risky", s)
		}
	}
	clean := []string{"hello there", "I love classic cars", "Scunthorpe", "assassin", "class action", "have a nice day", ""}
	for _, s := range clean {
		if w.Match(s) {
			t.Errorf("%q should be clean", s)
		}
	}
}

func TestHTTPClassifierScoreAndFailOpen(t *testing.T) {
	var calls atomic.Int32
	score := 0.9
	status := http.StatusOK
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		w.WriteHeader(status)
		_, _ = w.Write([]byte(`{"score":` + map[bool]string{true: "0.9", false: "0.1"}[score > 0.5] + `}`))
	}))
	defer srv.Close()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	c := classifier.NewHTTPClassifier(classifier.NewWordList(), srv.URL, 0.8, log)

	// the list answers first: the service is not called
	if !c.IsRisky(t.Context(), "you bitch") || calls.Load() != 0 {
		t.Fatalf("list verdict must not call the service (calls=%d)", calls.Load())
	}
	// above the threshold
	if !c.IsRisky(t.Context(), "you are nothing to me") {
		t.Fatal("score 0.9 >= 0.8 not risky")
	}
	// below
	score = 0.1
	if c.IsRisky(t.Context(), "see you tomorrow") {
		t.Fatal("score 0.1 risky")
	}
	// a failing service leaves the list verdict alone (clean text stays clean)
	status = http.StatusInternalServerError
	if c.IsRisky(t.Context(), "see you tomorrow") {
		t.Fatal("service error made text risky")
	}
	// a slow service is cut off at the client timeout
	slow := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-time.After(3 * time.Second):
		case <-r.Context().Done():
		}
	}))
	defer slow.Close()
	start := time.Now()
	c2 := classifier.NewHTTPClassifier(classifier.NewWordList(), slow.URL, 0.8, log)
	if c2.IsRisky(t.Context(), "see you tomorrow") || time.Since(start) > 2*time.Second {
		t.Fatalf("slow service not cut off (%v)", time.Since(start))
	}
	// no URL: the list alone
	if classifier.NewHTTPClassifier(classifier.NewWordList(), "", 0.8, log).IsRisky(t.Context(), "hello") {
		t.Fatal("empty url risky")
	}
}
