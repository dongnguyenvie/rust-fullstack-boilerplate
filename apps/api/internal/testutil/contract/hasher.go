package contract

import (
	"testing"

	"api/component/hasher"
)

// Hasher runs the hasher.Hasher suite.
func Hasher(t *testing.T, h hasher.Hasher) {
	t.Run("verify accepts the password and rejects another", func(t *testing.T) {
		enc, err := h.Hash("s3cret-Pass")
		if err != nil || enc == "" {
			t.Fatalf("hash: %q %v", enc, err)
		}
		if ok, err := h.Verify("s3cret-Pass", enc); err != nil || !ok {
			t.Fatalf("verify right: %v %v", ok, err)
		}
		if ok, err := h.Verify("s3cret-pass", enc); err != nil || ok {
			t.Fatalf("verify wrong: %v %v", ok, err)
		}
	})
	t.Run("salted: two hashes of one password differ", func(t *testing.T) {
		a, _ := h.Hash("same")
		b, _ := h.Hash("same")
		if a == b {
			t.Fatal("hashes must be salted")
		}
	})
	t.Run("hash does not contain the password", func(t *testing.T) {
		enc, _ := h.Hash("plain-text-marker")
		if contains(enc, "plain-text-marker") {
			t.Fatal("hash leaks the password")
		}
	})
	t.Run("empty password round trips", func(t *testing.T) {
		enc, err := h.Hash("")
		if err != nil {
			t.Fatal(err)
		}
		if ok, _ := h.Verify("", enc); !ok {
			t.Fatal("empty password must verify")
		}
	})
	t.Run("malformed hash is an error, never a match", func(t *testing.T) {
		for _, bad := range []string{"", "plain", "$argon2id$", "$bcrypt$a$b$c$d"} {
			if ok, err := h.Verify("x", bad); ok || err == nil {
				t.Fatalf("%q: ok=%v err=%v", bad, ok, err)
			}
		}
	})
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
