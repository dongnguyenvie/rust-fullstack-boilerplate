package biz

import (
	"context"
	"crypto"
	"crypto/rsa"
	"crypto/sha1" //nolint:gosec // SNS signature version 1 signs with SHA-1
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"

	"api/module/notifications/model"
)

// SNSEnvelope is the SNS HTTP(S) envelope
// (https://docs.aws.amazon.com/sns/latest/dg/sns-message-and-json-formats.html).
type SNSEnvelope struct {
	Type             string `json:"Type"`
	MessageID        string `json:"MessageId"`
	TopicArn         string `json:"TopicArn"`
	Message          string `json:"Message"`
	Timestamp        string `json:"Timestamp"`
	Signature        string `json:"Signature"`
	SignatureVersion string `json:"SignatureVersion"`
	SigningCertURL   string `json:"SigningCertURL"`
	Subject          string `json:"Subject"`
	Token            string `json:"Token"`
	SubscribeURL     string `json:"SubscribeURL"`
}

var snsHost = regexp.MustCompile(`^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$`)

var signedKeys = map[string][]string{
	"Notification":             {"Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"},
	"SubscriptionConfirmation": {"Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"},
	"UnsubscribeConfirmation":  {"Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"},
}

// sesSNS is MKT-20: Amazon SES events delivered by SNS, mapped to the normalised ProviderEvent of
// MKT-17. The SNS signature is checked against the AWS signing certificate and the topic must be
// in SES_SNS_TOPIC_ARNS.
type sesSNS struct {
	topics map[string]bool
	log    *slog.Logger
	client *http.Client
	mu     sync.Mutex
	certs  map[string]*x509.Certificate
}

func newSESSNS(topics []string, log *slog.Logger) *sesSNS {
	m := map[string]bool{}
	for _, t := range topics {
		if t = strings.TrimSpace(t); t != "" {
			m[t] = true
		}
	}
	return &sesSNS{topics: m, log: log, client: &http.Client{Timeout: 8 * time.Second}, certs: map[string]*x509.Certificate{}}
}

// SNSEnabled is false when no topic is configured: the endpoint then refuses every call.
func (s *Service) SNSEnabled() bool { return len(s.sns.topics) > 0 }

func isSNSURL(raw, suffix string) bool {
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "https" && snsHost.MatchString(u.Hostname()) && strings.HasSuffix(u.Path, suffix)
}

func (e SNSEnvelope) field(k string) string {
	switch k {
	case "Message":
		return e.Message
	case "MessageId":
		return e.MessageID
	case "Subject":
		return e.Subject
	case "Timestamp":
		return e.Timestamp
	case "TopicArn":
		return e.TopicArn
	case "Type":
		return e.Type
	case "SubscribeURL":
		return e.SubscribeURL
	case "Token":
		return e.Token
	}
	return ""
}

// VerifySNS reports an envelope from an allowed topic with a valid signature.
func (s *Service) VerifySNS(ctx context.Context, e SNSEnvelope) bool {
	x := s.sns
	keys, ok := signedKeys[e.Type]
	if !ok || !x.topics[e.TopicArn] || !isSNSURL(e.SigningCertURL, ".pem") {
		return false
	}
	var hash crypto.Hash
	switch e.SignatureVersion {
	case "1":
		hash = crypto.SHA1
	case "2":
		hash = crypto.SHA256
	default:
		return false
	}
	var payload strings.Builder
	for _, k := range keys {
		// Subject is signed only when present.
		if v := e.field(k); v != "" || k != "Subject" {
			payload.WriteString(k + "\n" + v + "\n")
		}
	}
	sig, err := base64.StdEncoding.DecodeString(e.Signature)
	if err != nil {
		return false
	}
	cert, err := x.cert(ctx, e.SigningCertURL)
	if err != nil {
		x.log.WarnContext(ctx, "sns verify failed", "err", err)
		return false
	}
	pub, ok := cert.PublicKey.(*rsa.PublicKey)
	if !ok {
		return false
	}
	var digest []byte
	if hash == crypto.SHA1 {
		d := sha1.Sum([]byte(payload.String())) //nolint:gosec // see import
		digest = d[:]
	} else {
		d := sha256.Sum256([]byte(payload.String()))
		digest = d[:]
	}
	return rsa.VerifyPKCS1v15(pub, hash, digest, sig) == nil
}

func (x *sesSNS) cert(ctx context.Context, rawURL string) (*x509.Certificate, error) {
	x.mu.Lock()
	c, ok := x.certs[rawURL]
	x.mu.Unlock()
	if ok {
		return c, nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, err
	}
	res, err := x.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("signing cert %d", res.StatusCode)
	}
	raw, err := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	if err != nil {
		return nil, err
	}
	block, _ := pem.Decode(raw)
	if block == nil {
		return nil, errors.New("signing cert: not PEM")
	}
	c, err = x509.ParseCertificate(block.Bytes)
	if err != nil {
		return nil, err
	}
	x.mu.Lock()
	x.certs[rawURL] = c
	x.mu.Unlock()
	return c, nil
}

// ConfirmSNSSubscription answers a SubscriptionConfirmation: SNS waits for a GET on SubscribeURL.
func (s *Service) ConfirmSNSSubscription(ctx context.Context, e SNSEnvelope) error {
	if !isSNSURL(e.SubscribeURL, "") {
		return nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, e.SubscribeURL, nil)
	if err != nil {
		return err
	}
	res, err := s.sns.client.Do(req)
	if err != nil {
		return err
	}
	_ = res.Body.Close()
	s.log.InfoContext(ctx, "sns subscription confirmed", "topic", e.TopicArn, "status", res.StatusCode)
	return nil
}

type sesEvent struct {
	NotificationType string `json:"notificationType"`
	EventType        string `json:"eventType"`
	Mail             struct {
		CommonHeaders struct {
			MessageID string `json:"messageId"`
		} `json:"commonHeaders"`
	} `json:"mail"`
	Bounce struct {
		BounceType       string `json:"bounceType"`
		BouncedRecipient []struct {
			EmailAddress string `json:"emailAddress"`
		} `json:"bouncedRecipients"`
	} `json:"bounce"`
	Complaint struct {
		ComplainedRecipients []struct {
			EmailAddress string `json:"emailAddress"`
		} `json:"complainedRecipients"`
	} `json:"complaint"`
}

// SNSEvents maps a Notification to provider events: permanent bounces, complaints and opens;
// everything else (transient bounce, delivery, send) maps to nothing.
func SNSEvents(e SNSEnvelope) []model.ProviderEvent {
	var ses sesEvent
	if err := json.Unmarshal([]byte(e.Message), &ses); err != nil {
		return nil
	}
	kind := ses.EventType
	if kind == "" {
		kind = ses.NotificationType
	}
	id := strings.TrimSpace(ses.Mail.CommonHeaders.MessageID)
	if id != "" && !strings.HasPrefix(id, "<") {
		id = "<" + id + ">"
	}
	var out []model.ProviderEvent
	switch kind {
	case "Bounce":
		if ses.Bounce.BounceType != "Permanent" {
			return nil
		}
		for _, r := range ses.Bounce.BouncedRecipient {
			if a := strings.TrimSpace(r.EmailAddress); a != "" {
				out = append(out, model.ProviderEvent{Type: "bounce", Email: a, MessageID: id})
			}
		}
	case "Complaint":
		for _, r := range ses.Complaint.ComplainedRecipients {
			if a := strings.TrimSpace(r.EmailAddress); a != "" {
				out = append(out, model.ProviderEvent{Type: "complaint", Email: a, MessageID: id})
			}
		}
	case "Open":
		if id != "" {
			out = append(out, model.ProviderEvent{Type: "open", MessageID: id})
		}
	}
	return out
}
