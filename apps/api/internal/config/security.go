package config

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"fmt"
)

// sampleJWTKeyFingerprint is the SHA-256 of the DER (PKIX) public key of the RS256 pair
// `.env.example` once shipped. Anyone holding that sample signs member and admin tokens, so
// production refuses it (ENG-576); the API keeps only this fingerprint, never the key.
const sampleJWTKeyFingerprint = "8f036de7ec82f4a11706264774927aff6051855c937d263fa9e84384d8e483ac"

// jwtKeygenHint is the command `.env.example` gives for a fresh pair.
const jwtKeygenHint = "generate a pair with the command in apps/api/.env.example (JWT block)"

// checkJWTKeys refuses, with APP_ENV=production, a JWT key of the sample pair (ENG-576), whichever
// of JWT_PRIVATE_KEY / JWT_PUBLIC_KEY carries it. Outside production a fresh clone boots (ENG-75):
// when both are empty it fills them with a throwaway pair made at boot, so access tokens do not
// survive a restart (clients refresh) and processes that must share tokens set a pair.
func (c *Config) checkJWTKeys() []error {
	if !c.IsProduction() {
		if c.Auth.JWTPrivateKey == "" && c.Auth.JWTPublicKey == "" {
			priv, pub, err := throwawayJWTPair()
			if err != nil {
				return []error{fmt.Errorf("config: JWT_PRIVATE_KEY is empty and no throwaway pair was made: %w", err)}
			}
			c.Auth.JWTPrivateKey, c.Auth.JWTPublicKey = priv, pub
		}
		return nil
	}
	var errs []error
	for _, k := range []struct{ name, value string }{
		{"JWT_PRIVATE_KEY", c.Auth.JWTPrivateKey},
		{"JWT_PUBLIC_KEY", c.Auth.JWTPublicKey},
	} {
		if k.value != "" && jwtKeyFingerprint(k.value) == sampleJWTKeyFingerprint {
			errs = append(errs, fmt.Errorf("config: %s is the sample key .env.example once shipped and is refused in production; %s", k.name, jwtKeygenHint))
		}
	}
	return errs
}

// jwtKeyFingerprint is the hex SHA-256 of the PKIX DER public key of a base64 PEM key (an RSA
// private key in PKCS#1 or PKCS#8, or a public key in PKIX or PKCS#1), so a private key and its
// public half, however encoded, share one fingerprint. An unreadable key gives "" (jwt.New
// reports it at boot).
func jwtKeyFingerprint(b64 string) string {
	raw, err := base64.StdEncoding.DecodeString(b64)
	if err != nil {
		return ""
	}
	block, _ := pem.Decode(raw)
	if block == nil {
		return ""
	}
	var pub any
	if k, err := x509.ParsePKIXPublicKey(block.Bytes); err == nil {
		pub = k
	} else if k, err := x509.ParsePKCS1PublicKey(block.Bytes); err == nil {
		pub = k
	} else if k, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
		signer, ok := k.(crypto.Signer)
		if !ok {
			return ""
		}
		pub = signer.Public()
	} else if k, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
		pub = k.Public()
	} else {
		return ""
	}
	der, err := x509.MarshalPKIXPublicKey(pub)
	if err != nil {
		return ""
	}
	sum := sha256.Sum256(der)
	return hex.EncodeToString(sum[:])
}

// throwawayJWTPair makes an RSA 2048 pair as the base64 PEM JWT_PRIVATE_KEY / JWT_PUBLIC_KEY take.
func throwawayJWTPair() (private, public string, err error) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		return "", "", err
	}
	privDER, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		return "", "", err
	}
	pubDER, err := x509.MarshalPKIXPublicKey(&key.PublicKey)
	if err != nil {
		return "", "", err
	}
	enc := func(kind string, der []byte) string {
		return base64.StdEncoding.EncodeToString(pem.EncodeToMemory(&pem.Block{Type: kind, Bytes: der}))
	}
	return enc("PRIVATE KEY", privDER), enc("PUBLIC KEY", pubDER), nil
}
