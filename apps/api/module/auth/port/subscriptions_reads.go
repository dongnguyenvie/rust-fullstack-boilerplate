package port

import "context"

// SubscriptionsReads answers the subscriptions module's session read, one query per call.
type SubscriptionsReads interface {
	// SharesDevice is whether the two members were ever signed in on the same device id (SUB-35).
	SharesDevice(ctx context.Context, a, b string) (bool, error)
}
