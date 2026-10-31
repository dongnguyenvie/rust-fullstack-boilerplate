package biz

import (
	"slices"

	"api/component/screening"
	"api/internal/enum"
	"api/module/moderation/model"
)

// outcome is a decision on a review.
type outcome struct {
	Status enum.PhotoReviewStatus
	Reason *string
}

func reasonOf(s string) *string { return &s }

// classify applies the thresholds of MOD-4 to the top-level labels.
func classify(cfg Config, labels []screening.Label) outcome {
	rejectAt, reviewAt, rejectLabels := cfg.RejectAt, cfg.ReviewAt, cfg.RejectLabels
	if rejectAt == 0 {
		rejectAt = model.DefaultRejectAt
	}
	if reviewAt == 0 {
		reviewAt = model.DefaultReviewAt
	}
	if len(rejectLabels) == 0 {
		rejectLabels = model.DefaultRejectLabels
	}
	var considered []screening.Label
	for _, l := range labels {
		if l.Parent == "" {
			considered = append(considered, l)
		}
	}
	if len(considered) == 0 {
		considered = labels
	}
	var rejecting, doubtful *screening.Label
	for i, l := range considered {
		if slices.Contains(rejectLabels, l.Name) && l.Confidence >= rejectAt && (rejecting == nil || l.Confidence > rejecting.Confidence) {
			rejecting = &considered[i]
		}
		if l.Confidence >= reviewAt && (doubtful == nil || l.Confidence > doubtful.Confidence) {
			doubtful = &considered[i]
		}
	}
	switch {
	case rejecting != nil:
		return outcome{enum.PhotoReviewStatusRejected, &rejecting.Name}
	case doubtful != nil:
		return outcome{enum.PhotoReviewStatusNeedsReview, &doubtful.Name}
	}
	return outcome{Status: enum.PhotoReviewStatusApproved}
}
