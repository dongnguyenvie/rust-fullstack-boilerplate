package biz

import (
	"context"
	"crypto"
	"crypto/rsa"
	"crypto/sha1" //nolint:gosec // SNS signature version 1 signs with SHA-1
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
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
)

var snsHost = regexp.MustCompile(`^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$`)

var signedKeys = map[string][]string{
	"Notification":             {"Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"},
	"SubscriptionConfirmation": {"Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"},
	"UnsubscribeConfirmation":  {"Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"},
}

// VerifySNS is MKT-20: Amazon SES events delivered by SNS. The SNS signature is checked against the
// AWS signing certificate and the topic must be in SES_SNS_TOPIC_ARNS. One instance serves the
// webhook, so the certificates it fetched stay cached.
type VerifySNS struct {
	topics map[string]bool
	log    *slog.Logger
	client *http.Client
	mu     sync.Mutex
	certs  map[string]*x509.Certificate
}

// NewVerifySNS returns the verifier.
func NewVerifySNS(d Deps) *VerifySNS {
	m := map[string]bool{}
	for _, t := range d.Config.SNSTopicARNs {
		if t = strings.TrimSpace(t); t != "" {
			m[t] = true
		}
	}
	return &VerifySNS{topics: m, log: d.Log, client: &http.Client{Timeout: 8 * time.Second}, certs: map[string]*x509.Certificate{}}
}

// Enabled is false when no topic is configured: the endpoint then refuses every call.
func (v *VerifySNS) Enabled() bool { return len(v.topics) > 0 }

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

// Run reports an envelope from an allowed topic with a valid signature.
func (v *VerifySNS) Run(ctx context.Context, e SNSEnvelope) bool {
	keys, ok := signedKeys[e.Type]
	if !ok || !v.topics[e.TopicArn] || !isSNSURL(e.SigningCertURL, ".pem") {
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
		if val := e.field(k); val != "" || k != "Subject" {
			payload.WriteString(k + "\n" + val + "\n")
		}
	}
	sig, err := base64.StdEncoding.DecodeString(e.Signature)
	if err != nil {
		return false
	}
	cert, err := v.cert(ctx, e.SigningCertURL)
	if err != nil {
		v.log.WarnContext(ctx, "sns verify failed", "err", err)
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

func (v *VerifySNS) cert(ctx context.Context, rawURL string) (*x509.Certificate, error) {
	v.mu.Lock()
	c, ok := v.certs[rawURL]
	v.mu.Unlock()
	if ok {
		return c, nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, err
	}
	res, err := v.client.Do(req)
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
	v.mu.Lock()
	v.certs[rawURL] = c
	v.mu.Unlock()
	return c, nil
}

// Confirm answers a SubscriptionConfirmation: SNS waits for a GET on SubscribeURL.
func (v *VerifySNS) Confirm(ctx context.Context, e SNSEnvelope) error {
	if !isSNSURL(e.SubscribeURL, "") {
		return nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, e.SubscribeURL, nil)
	if err != nil {
		return err
	}
	res, err := v.client.Do(req)
	if err != nil {
		return err
	}
	_ = res.Body.Close()
	v.log.InfoContext(ctx, "sns subscription confirmed", "topic", e.TopicArn, "status", res.StatusCode)
	return nil
}
