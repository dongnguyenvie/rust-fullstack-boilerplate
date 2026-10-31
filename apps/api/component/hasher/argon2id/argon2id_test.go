package argon2id_test

import (
	"testing"

	"api/component/hasher/argon2id"
	"api/internal/testutil/contract"
)

var fast = argon2id.Params{Memory: 1024, Time: 1, Threads: 1, SaltLen: 16, KeyLen: 32}

func TestHasherContract(t *testing.T) { contract.Hasher(t, argon2id.New(fast)) }

func TestPHCFormat(t *testing.T) {
	enc, _ := argon2id.New(argon2id.DefaultParams).Hash("x")
	if len(enc) < 20 || enc[:19] != "$argon2id$v=19$m=65" {
		t.Fatalf("not the node-argon2 PHC format: %s", enc)
	}
	// Verify reads the parameters from the hash, not from the hasher.
	if ok, err := argon2id.New(fast).Verify("x", enc); err != nil || !ok {
		t.Fatalf("cross-param verify: %v %v", ok, err)
	}
}
