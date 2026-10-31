// Package provider holds the external services of the chats module behind the biz interfaces:
// the offensive-text classifier (CHA-62, CHA-63), GIFs (CHA-70) and video calls (CHA-104..106).
package provider

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"sort"
	"strings"
	"time"
	"unicode"

	"golang.org/x/text/unicode/norm"

	"api/module/chats/biz"
	"api/module/chats/model"
)

var leet = map[rune]rune{'0': 'o', '1': 'i', '3': 'e', '4': 'a', '@': 'a', '$': 's'}

// Normalize is CHA-62: lower case (NFC), leetspeak undone, runs of one letter collapsed to one,
// other symbols to single spaces.
func Normalize(text string) string {
	var b strings.Builder
	var prev rune
	space := true
	for _, r := range strings.ToLower(norm.NFC.String(text)) {
		if l, ok := leet[r]; ok {
			r = l
		}
		switch {
		case unicode.IsLetter(r):
			if r == prev {
				continue
			}
			b.WriteRune(r)
			space = false
		case unicode.IsNumber(r):
			b.WriteRune(r)
			space = false
		default:
			if !space {
				b.WriteByte(' ')
				space = true
			}
		}
		prev = r
	}
	return strings.TrimSpace(b.String())
}

// WordList is the CHA-62 classifier: the EN / VI list, whole words only.
type WordList struct{ terms []string }

var _ biz.Classifier = (*WordList)(nil)

// NewWordList builds the classifier from the built-in lists.
func NewWordList() *WordList {
	seen := map[string]bool{}
	var terms []string
	for _, w := range append(append([]string{}, model.OffensiveWordsEN...), model.OffensiveWordsVI...) {
		if t := Normalize(w); t != "" && !seen[t] {
			seen[t] = true
			terms = append(terms, t)
		}
	}
	sort.Slice(terms, func(i, j int) bool { return len(terms[i]) > len(terms[j]) })
	return &WordList{terms: terms}
}

// Match reports a listed word or phrase in text. After normalization words are separated by
// single spaces, so a whole-word match is a match between spaces.
func (w *WordList) Match(text string) bool {
	padded := " " + Normalize(text) + " "
	for _, t := range w.terms {
		if strings.Contains(padded, " "+t+" ") {
			return true
		}
	}
	return false
}

// IsRisky implements biz.Classifier.
func (w *WordList) IsRisky(_ context.Context, text string) bool { return w.Match(text) }

// HTTPClassifier is CHA-63: the word list plus a scoring service (`{ text }` → `{ score }`). A
// failed or slow call leaves the word-list verdict alone.
type HTTPClassifier struct {
	words     *WordList
	url       string
	threshold float64
	client    *http.Client
	log       *slog.Logger
}

var _ biz.Classifier = (*HTTPClassifier)(nil)

// NewHTTPClassifier returns the classifier; an empty url is the word list alone.
func NewHTTPClassifier(words *WordList, url string, threshold float64, log *slog.Logger) *HTTPClassifier {
	return &HTTPClassifier{words: words, url: url, threshold: threshold, client: &http.Client{Timeout: 800 * time.Millisecond}, log: log}
}

// IsRisky implements biz.Classifier.
func (h *HTTPClassifier) IsRisky(ctx context.Context, text string) bool {
	if h.words.Match(text) {
		return true
	}
	if h.url == "" {
		return false
	}
	score, err := h.score(ctx, text)
	if err != nil {
		h.log.WarnContext(ctx, "chats: offensive text provider failed, word list only", "err", err)
		return false
	}
	return score != nil && *score >= h.threshold
}

func (h *HTTPClassifier) score(ctx context.Context, text string) (*float64, error) {
	body, _ := json.Marshal(map[string]string{"text": text})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, h.url, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := h.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode/100 != 2 {
		return nil, fmt.Errorf("HTTP %d", res.StatusCode)
	}
	var out struct {
		Score *float64 `json:"score"`
	}
	if err := json.NewDecoder(res.Body).Decode(&out); err != nil {
		return nil, err
	}
	return out.Score, nil
}
