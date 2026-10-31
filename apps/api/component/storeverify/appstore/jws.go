package appstore

import (
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/asn1"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// Apple's marker extensions: the leaf of a signed payload and the WWDR intermediate.
var (
	oidLeaf         = asn1.ObjectIdentifier{1, 2, 840, 113635, 100, 6, 11, 1}
	oidIntermediate = asn1.ObjectIdentifier{1, 2, 840, 113635, 100, 6, 2, 1}
)

type jwsHeader struct {
	Alg string   `json:"alg"`
	X5c []string `json:"x5c"`
}

// verifyJWS checks a compact JWS signed by Apple: ES256, an x5c chain of leaf, intermediate and
// root where the root is one of roots, the Apple marker extensions, then the signature. It
// returns the payload bytes.
func verifyJWS(signed string, roots []*x509.Certificate, now time.Time) ([]byte, error) {
	parts := strings.Split(signed, ".")
	if len(parts) != 3 {
		return nil, fmt.Errorf("not a compact JWS")
	}
	rawHeader, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return nil, fmt.Errorf("header: %w", err)
	}
	var h jwsHeader
	if err := json.Unmarshal(rawHeader, &h); err != nil {
		return nil, fmt.Errorf("header: %w", err)
	}
	if h.Alg != "ES256" || len(h.X5c) != 3 {
		return nil, fmt.Errorf("unexpected alg %q or chain of %d", h.Alg, len(h.X5c))
	}
	chain := make([]*x509.Certificate, len(h.X5c))
	for i, c := range h.X5c {
		der, err := base64.StdEncoding.DecodeString(c)
		if err != nil {
			return nil, fmt.Errorf("x5c[%d]: %w", i, err)
		}
		if chain[i], err = x509.ParseCertificate(der); err != nil {
			return nil, fmt.Errorf("x5c[%d]: %w", i, err)
		}
	}
	leaf, intermediate, root := chain[0], chain[1], chain[2]
	trusted := false
	for _, r := range roots {
		if r.Equal(root) {
			trusted = true
			break
		}
	}
	if !trusted {
		return nil, fmt.Errorf("root certificate is not an Apple root")
	}
	if !hasExtension(leaf, oidLeaf) || !hasExtension(intermediate, oidIntermediate) {
		return nil, fmt.Errorf("missing Apple certificate markers")
	}
	pool, inter := x509.NewCertPool(), x509.NewCertPool()
	for _, r := range roots {
		pool.AddCert(r)
	}
	inter.AddCert(intermediate)
	if _, err := leaf.Verify(x509.VerifyOptions{
		Roots: pool, Intermediates: inter, CurrentTime: now, KeyUsages: []x509.ExtKeyUsage{x509.ExtKeyUsageAny},
	}); err != nil {
		return nil, fmt.Errorf("chain: %w", err)
	}
	key, ok := leaf.PublicKey.(*ecdsa.PublicKey)
	if !ok {
		return nil, fmt.Errorf("leaf key is not ECDSA")
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return nil, fmt.Errorf("signature: %w", err)
	}
	if err := jwt.SigningMethodES256.Verify(parts[0]+"."+parts[1], sig, key); err != nil {
		return nil, fmt.Errorf("signature: %w", err)
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return nil, fmt.Errorf("payload: %w", err)
	}
	return payload, nil
}

func hasExtension(c *x509.Certificate, oid asn1.ObjectIdentifier) bool {
	for _, e := range c.Extensions {
		if e.Id.Equal(oid) {
			return true
		}
	}
	return false
}

// parseRoots decodes the APP_STORE_ROOT_CERTS values (DER, base64).
func parseRoots(values []string) ([]*x509.Certificate, error) {
	var roots []*x509.Certificate
	for _, v := range values {
		v = strings.TrimSpace(v)
		if v == "" {
			continue
		}
		der, err := base64.StdEncoding.DecodeString(v)
		if err != nil {
			return nil, fmt.Errorf("APP_STORE_ROOT_CERTS: %w", err)
		}
		c, err := x509.ParseCertificate(der)
		if err != nil {
			return nil, fmt.Errorf("APP_STORE_ROOT_CERTS: %w", err)
		}
		roots = append(roots, c)
	}
	return roots, nil
}
