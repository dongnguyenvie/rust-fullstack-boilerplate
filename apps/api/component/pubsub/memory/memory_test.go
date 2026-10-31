package memory_test

import (
	"testing"

	"api/component/pubsub"
	"api/component/pubsub/memory"
	"api/internal/testutil/contract"
)

func TestPubSubContract(t *testing.T) {
	contract.PubSub(t, func(t *testing.T) pubsub.PubSub {
		ps := memory.New(8)
		t.Cleanup(func() { _ = ps.Close() })
		return ps
	})
}
