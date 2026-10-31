package admin

import (
	"encoding/json"

	"api/module/admin/model"
)

// backfillDays reads {"days": n} from the payload of the backfill job.
func backfillDays(payload []byte) int {
	var p struct {
		Days int `json:"days"`
	}
	if json.Unmarshal(payload, &p) != nil || p.Days <= 0 {
		return model.MetricsBackfillDays
	}
	return p.Days
}
