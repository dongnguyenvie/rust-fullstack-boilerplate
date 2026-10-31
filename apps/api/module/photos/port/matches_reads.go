package port

import "context"

// BlurPreviews are the likes-you tiles of several members, in the order of userIDs, with one photo
// read (MAT-27).
func (a *Adapter) BlurPreviews(ctx context.Context, userIDs []string) []LikePreview {
	return a.svc.BlurPreviews(ctx, userIDs)
}
