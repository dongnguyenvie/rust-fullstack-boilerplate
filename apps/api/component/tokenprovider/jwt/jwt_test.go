package jwt_test

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/pem"
	"testing"
	"time"

	"api/component/tokenprovider"
	"api/component/tokenprovider/jwt"
	"api/internal/testutil/contract"
)

func keys(t *testing.T) (priv, pub string) {
	t.Helper()
	k, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	p := pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(k)})
	der, _ := x509.MarshalPKIXPublicKey(&k.PublicKey)
	q := pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: der})
	return base64.StdEncoding.EncodeToString(p), base64.StdEncoding.EncodeToString(q)
}

func TestProviderContract(t *testing.T) {
	priv, pub := keys(t)
	p, err := jwt.New(priv, pub)
	if err != nil {
		t.Fatal(err)
	}
	priv2, pub2 := keys(t)
	other, _ := jwt.New(priv2, pub2)
	contract.TokenProvider(t, p, other)
}

func TestVerifyOnlyAndBadKeys(t *testing.T) {
	priv, pub := keys(t)
	signer, _ := jwt.New(priv, pub)
	verifier, err := jwt.New("", pub)
	if err != nil {
		t.Fatal(err)
	}
	tok, _ := signer.Issue(tokenprovider.Claims{Subject: "u", Audience: tokenprovider.AudienceAdmin}, time.Minute)
	if _, err := verifier.Parse(tok.Value, tokenprovider.AudienceAdmin); err != nil {
		t.Fatalf("verify-only parse: %v", err)
	}
	if _, err := verifier.Issue(tokenprovider.Claims{Subject: "u"}, time.Minute); err == nil {
		t.Fatal("verify-only provider must not issue")
	}
	for _, c := range [][2]string{{"", ""}, {"", "!!!"}, {"", base64.StdEncoding.EncodeToString([]byte("nope"))}, {"zzz", pub}} {
		if _, err := jwt.New(c[0], c[1]); err == nil {
			t.Fatalf("keys %q should fail", c)
		}
	}
}
