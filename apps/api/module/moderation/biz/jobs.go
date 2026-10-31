package biz

import (
	"context"
	"encoding/json"

	"api/component/queue"
)

// HandleEndSuspension is the delayed job that ends a suspension at its time (MOD-32).
func (s *Service) HandleEndSuspension(ctx context.Context, job queue.Job) error {
	var j suspensionEnd
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	_, err := s.EndSuspension(ctx, j.UserID, j.ActionID)
	return err
}

// HandleSweepSuspensions is the hourly backstop for lost expiry jobs.
func (s *Service) HandleSweepSuspensions(ctx context.Context, _ queue.Job) error {
	return s.SweepSuspensions(ctx)
}

// HandleSweepClaims deletes expired claims.
func (s *Service) HandleSweepClaims(ctx context.Context, _ queue.Job) error {
	return s.SweepClaims(ctx)
}
