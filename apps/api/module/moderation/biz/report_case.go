package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/module/moderation/model"
	safetyport "api/module/safety/port"
)

// EvidencePhoto is a signed image of an evidence snapshot.
type EvidencePhoto struct {
	PhotoID *string
	URL     string
}

// Evidence is one snapshot of a report; the chat part needs evidence:read (MOD-34).
type Evidence struct {
	ID              string
	ProfileSnapshot json.RawMessage
	ChatSnapshot    json.RawMessage
	Photos          []EvidencePhoto
	ChatPhotos      []EvidencePhoto
	ChatVoices      []EvidencePhoto
	CreatedAt       time.Time
}

// ReportDetail is a report with its evidence, the target's other reports and sanctions (MOD-14).
type ReportDetail struct {
	ReportItem
	ReporterFirstName *string
	Evidence          []Evidence
	TargetReports     []ReportItem
	TargetActions     []Action
}

// ReportCaseStore is what the case page needs from storage.
type ReportCaseStore interface {
	ClaimsStore
	ModerationActionsStore
}

// ReportCase is the case page of a report; opening it logs evidence.view (MOD-14, MOD-27).
type ReportCase struct {
	store ReportCaseStore
	items reportItems
	audit *Recorder
	d     Deps
}

// NewReportCase returns the use case.
func NewReportCase(store ReportCaseStore, d Deps) *ReportCase {
	return &ReportCase{store: store, items: newReportItems(store, d), audit: NewRecorder(d), d: d}
}

// Run reads the case; canReadEvidence shows the chat part.
func (u *ReportCase) Run(ctx context.Context, actorID, id string, canReadEvidence bool) (ReportDetail, error) {
	r, err := u.d.Reports.Report(ctx, id)
	if err != nil {
		return ReportDetail{}, err
	}
	if r == nil {
		return ReportDetail{}, model.ErrNotFound
	}
	snaps, err := u.d.Reports.Snapshots(ctx, r.ID)
	if err != nil {
		return ReportDetail{}, err
	}
	others, err := u.d.Reports.ReportsOfTarget(ctx, r.ReportedID, r.ID, 50)
	if err != nil {
		return ReportDetail{}, err
	}
	actions, err := u.store.ActionsOf(ctx, r.ReportedID, 50)
	if err != nil {
		return ReportDetail{}, err
	}
	items, err := u.items.of(ctx, append([]safetyport.ModerationReport{*r}, others...))
	if err != nil {
		return ReportDetail{}, err
	}
	states, err := u.d.Accounts.States(ctx, []string{r.ReporterID})
	if err != nil {
		return ReportDetail{}, err
	}
	d := ReportDetail{ReportItem: items[0], ReporterFirstName: states[r.ReporterID].FirstName, TargetReports: items[1:], Evidence: []Evidence{}, TargetActions: actionsOf(actions)}
	hasChat := false
	for _, sn := range snaps {
		ev, chat := u.evidence(ctx, sn, canReadEvidence)
		hasChat = hasChat || chat
		d.Evidence = append(d.Evidence, ev)
	}
	_ = u.audit.Record(ctx, model.AuditEntry{Actor: actorID, Action: model.AuditEvidenceView, Entity: model.AuditEntityReport, EntityID: r.ID, Target: r.ReportedID,
		After: map[string]any{"reportedId": r.ReportedID, "chat": canReadEvidence && hasChat}})
	return d, nil
}

type evidenceObject struct {
	Key    string
	Bucket string
}

// evidence signs the images of one snapshot; chat reports whether its chat part was shown.
func (u *ReportCase) evidence(ctx context.Context, sn safetyport.ModerationSnapshot, canReadEvidence bool) (Evidence, bool) {
	ev := Evidence{ID: sn.ID, Photos: []EvidencePhoto{}, ChatPhotos: []EvidencePhoto{}, ChatVoices: []EvidencePhoto{}, CreatedAt: sn.CreatedAt}
	if len(sn.ProfileSnapshot) > 0 {
		ev.ProfileSnapshot = sn.ProfileSnapshot
		var p struct {
			Photos []struct {
				PhotoID string
				Key     string
				Bucket  string
			}
		}
		if json.Unmarshal(ev.ProfileSnapshot, &p) == nil {
			for _, ph := range p.Photos {
				id := ph.PhotoID
				ev.Photos = u.appendSigned(ctx, ev.Photos, &id, ph.Key)
			}
		}
	}
	if len(sn.ChatSnapshot) == 0 || !canReadEvidence {
		return ev, false
	}
	ev.ChatSnapshot = sn.ChatSnapshot
	var c struct {
		Messages []struct {
			ID    string
			Photo *evidenceObject
			Voice *evidenceObject
		}
	}
	if json.Unmarshal(ev.ChatSnapshot, &c) == nil {
		for _, m := range c.Messages {
			id := m.ID
			if m.Photo != nil {
				ev.ChatPhotos = u.appendSigned(ctx, ev.ChatPhotos, &id, m.Photo.Key)
			}
			if m.Voice != nil {
				ev.ChatVoices = u.appendSigned(ctx, ev.ChatVoices, &id, m.Voice.Key)
			}
		}
	}
	return ev, true
}

func (u *ReportCase) appendSigned(ctx context.Context, list []EvidencePhoto, id *string, key string) []EvidencePhoto {
	url, err := u.d.Signer.PresignGet(ctx, key, model.ImageURLTTL)
	if err != nil {
		u.d.Log.WarnContext(ctx, "moderation: signing evidence failed", "key", key, "err", err)
		return list
	}
	return append(list, EvidencePhoto{PhotoID: id, URL: url})
}
