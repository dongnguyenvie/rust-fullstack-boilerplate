package http

import (
	"context"
	"encoding/json"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// EvidencePhoto is a signed image of an evidence snapshot.
type EvidencePhoto struct {
	PhotoID *string `json:"photoId"`
	URL     string  `json:"url"`
}

// Evidence is one snapshot of a report; the chat part needs evidence:read (MOD-34).
type Evidence struct {
	ID              string          `json:"id"`
	ProfileSnapshot json.RawMessage `json:"profileSnapshot" type:"object" nullable:"true"`
	ChatSnapshot    json.RawMessage `json:"chatSnapshot" type:"object" nullable:"true"`
	Photos          []EvidencePhoto `json:"photos"`
	ChatPhotos      []EvidencePhoto `json:"chatPhotos"`
	ChatVoices      []EvidencePhoto `json:"chatVoices"`
	CreatedAt       time.Time       `json:"createdAt"`
}

// ReportDetail is a report with its evidence, the target's other reports and sanctions (MOD-14).
type ReportDetail struct {
	ReportItem
	ReporterFirstName *string      `json:"reporterFirstName"`
	Evidence          []Evidence   `json:"evidence"`
	TargetReports     []ReportItem `json:"targetReports"`
	TargetActions     []Action     `json:"targetActions"`
}

// ReportOutput is the body of adminReport.
type ReportOutput struct {
	Report ReportDetail `json:"report"`
}

func evidencePhotoOf(p biz.EvidencePhoto) EvidencePhoto {
	return EvidencePhoto{PhotoID: p.PhotoID, URL: p.URL}
}

func evidenceOf(e biz.Evidence) Evidence {
	return Evidence{ID: e.ID, ProfileSnapshot: e.ProfileSnapshot, ChatSnapshot: e.ChatSnapshot, Photos: listOf(e.Photos, evidencePhotoOf),
		ChatPhotos: listOf(e.ChatPhotos, evidencePhotoOf), ChatVoices: listOf(e.ChatVoices, evidencePhotoOf), CreatedAt: e.CreatedAt}
}

func reportDetailOf(d biz.ReportDetail) ReportDetail {
	return ReportDetail{ReportItem: reportItemOf(d.ReportItem), ReporterFirstName: d.ReporterFirstName, Evidence: listOf(d.Evidence, evidenceOf),
		TargetReports: listOf(d.TargetReports, reportItemOf), TargetActions: listOf(d.TargetActions, actionOf)}
}

func (h *Handler) registerAdminReport(api huma.API) {
	uc := biz.NewReportCase(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminReport", get, "/admin/moderation/reports/{id}", "A report with its evidence; logs evidence.view (MOD-14, MOD-27)", enum.PermissionKeyReportRead),
		func(ctx context.Context, in *idPath) (*httpx.Output[ReportOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			canEvidence := grants(ctx, enum.PermissionKeyEvidenceRead) == nil
			r, err := uc.Run(ctx, id, in.ID, canEvidence)
			return httpx.Wrap(ReportOutput{Report: reportDetailOf(r)}, err)
		})
}
