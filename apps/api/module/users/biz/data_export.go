package biz

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"api/common/ids"
	"api/component/queue"
	"api/internal/enum"
	"api/module/users/model"
)

// ExportStore persists data export requests (ACC-140..145).
type ExportStore interface {
	LatestExport(ctx context.Context, userID string) (*model.DataExport, error)
	// LatestCountedExport is the newest request that did not fail (ACC-140 cooldown).
	LatestCountedExport(ctx context.Context, userID string) (*model.DataExport, error)
	CreateExport(ctx context.Context, row model.DataExport) error
	FindExport(ctx context.Context, id string) (*model.DataExport, error)
	MarkExportReady(ctx context.Context, id string, readyAt, expiresAt time.Time, key, bucket string, size int64) error
	MarkExportFailed(ctx context.Context, id string) error
	DueExports(ctx context.Context, now time.Time, limit int) ([]model.DataExport, error)
	MarkExportExpired(ctx context.Context, id string) error
	ExportsOf(ctx context.Context, userID string) ([]model.DataExport, error)
	ListConsents(ctx context.Context, userID string) ([]model.Consent, error)
}

// ExportFile is one file of the ZIP: JSON (marshalled indented) or raw Body.
type ExportFile struct {
	Name string
	JSON any
	Body []byte
}

// ExportSource adds the member's files a module owns (profile.json, photos/, matches.json, ...).
type ExportSource interface {
	ExportFiles(ctx context.Context, userID string) ([]ExportFile, error)
}

// DataExport is the member's export; the file key is never exposed.
type DataExport struct {
	ID          string                `json:"id"`
	Status      enum.DataExportStatus `json:"status"`
	RequestedAt time.Time             `json:"requestedAt"`
	ReadyAt     *time.Time            `json:"readyAt"`
	ExpiresAt   *time.Time            `json:"expiresAt"`
}

func toDataExport(r *model.DataExport) *DataExport {
	if r == nil {
		return nil
	}
	return &DataExport{ID: r.ID, Status: enum.DataExportStatus(r.Status), RequestedAt: r.RequestedAt, ReadyAt: r.ReadyAt, ExpiresAt: r.ExpiresAt}
}

const exportReadme = `Heart Flint: a copy of your personal data

account.json                 your account and linked sign-in methods
profile.json                 your profile and discovery settings
photos/                      your photos (originals) and photos.json
matches.json                 your matches (the other member's first name only)
messages.json                the messages you sent
swipes.json                  your swipes (the other member's first name only)
blocks_reports_made.json     blocks you made and reports you filed
consents.json                the documents you accepted
subscriptions.json           your store purchases and entitlements

Not included: messages you received, reports about you, moderation notes and
internal flags, and other members' personal data beyond a first name.
`

type exportJob struct {
	ExportID string `json:"exportId"`
}

// MyDataExport is the latest export, or nil (ACC-145).
func (s *Service) MyDataExport(ctx context.Context, userID string) (*DataExport, error) {
	r, err := s.Store.LatestExport(ctx, userID)
	if err != nil {
		return nil, err
	}
	return toDataExport(r), nil
}

// RequestDataExport is ACC-140: one request per 24 hours; a failed one does not count.
func (s *Service) RequestDataExport(ctx context.Context, userID string) (*DataExport, error) {
	now := s.Clock.Now()
	last, err := s.Store.LatestCountedExport(ctx, userID)
	if err != nil {
		return nil, err
	}
	if last != nil {
		if retryAt := last.RequestedAt.Add(model.ExportCooldown); retryAt.After(now) {
			return nil, model.ErrExportRateLimited.WithExtra("retryAt", retryAt.UTC())
		}
	}
	row := model.DataExport{ID: ids.New(), UserID: userID, Status: string(enum.DataExportStatusPending), RequestedAt: now, CreatedAt: now}
	if err := s.Store.CreateExport(ctx, row); err != nil {
		return nil, err
	}
	raw, err := json.Marshal(exportJob{ExportID: row.ID})
	if err != nil {
		return nil, err
	}
	if _, err := s.Jobs.Enqueue(ctx, model.JobBuildDataExport, raw, queue.WithID(model.JobBuildDataExport+":"+row.ID)); err != nil {
		return nil, err
	}
	s.Log.InfoContext(ctx, "data_export_requested", "userId", userID, "exportId", row.ID)
	return toDataExport(&row), nil
}

// DownloadDataExport is ACC-143: a storage URL valid 5 minutes for the member's own, ready export.
func (s *Service) DownloadDataExport(ctx context.Context, userID, id string) (string, error) {
	r, err := s.Store.FindExport(ctx, id)
	if err != nil {
		return "", err
	}
	if r == nil || r.UserID != userID {
		return "", model.ErrNotFound
	}
	if r.Status == string(enum.DataExportStatusExpired) || (r.ExpiresAt != nil && !r.ExpiresAt.After(s.Clock.Now())) {
		return "", model.ErrExportExpired
	}
	if r.Status != string(enum.DataExportStatusReady) || r.StorageKey == nil {
		return "", model.ErrExportNotReady
	}
	return s.Uploads.PresignGet(ctx, *r.StorageKey, model.ExportDownloadURLTTL)
}

// RunBuildDataExport is the users.build-data-export job: builds the ZIP, stores it, marks the row
// ready and mails the link (ACC-141, ACC-142). When the last attempt fails the member can ask
// again at once (ACC-144).
func (s *Service) RunBuildDataExport(ctx context.Context, job queue.Job, maxAttempts int) error {
	var j exportJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	err := s.buildDataExport(ctx, j.ExportID)
	if err != nil && (job.Attempt >= maxAttempts || queue.IsPermanent(err)) {
		if ferr := s.Store.MarkExportFailed(ctx, j.ExportID); ferr != nil {
			s.Log.WarnContext(ctx, "users: export not marked failed", "exportId", j.ExportID, "err", ferr)
		}
	}
	return err
}

func (s *Service) buildDataExport(ctx context.Context, exportID string) error {
	r, err := s.Store.FindExport(ctx, exportID)
	if err != nil {
		return err
	}
	// Already done (retry after the mail step) or gone (account purged): nothing to build.
	if r == nil || r.Status != string(enum.DataExportStatusPending) {
		return nil
	}
	body, err := s.exportZip(ctx, r.UserID)
	if err != nil {
		return err
	}
	key := "exports/" + r.UserID + "/" + exportID + ".zip"
	if err := s.putObject(ctx, key, "application/zip", body); err != nil {
		return err
	}
	readyAt := s.Clock.Now()
	expiresAt := readyAt.Add(model.ExportTTL)
	if err := s.Store.MarkExportReady(ctx, exportID, readyAt, expiresAt, key, s.Uploads.Bucket(), int64(len(body))); err != nil {
		return err
	}
	s.notifyExportReady(ctx, r.UserID, expiresAt)
	s.Log.InfoContext(ctx, "data_export_ready", "exportId", exportID, "bytes", len(body))
	return nil
}

// putObject uploads through a presigned PUT (the upload provider has no server-side put).
func (s *Service) putObject(ctx context.Context, key, contentType string, body []byte) error {
	put, err := s.Uploads.PresignPut(ctx, key, contentType, int64(len(body)), 10*time.Minute)
	if err != nil {
		return err
	}
	method := put.Method
	if method == "" {
		method = http.MethodPut
	}
	req, err := http.NewRequestWithContext(ctx, method, put.URL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	for k, v := range put.Headers {
		req.Header.Set(k, v)
	}
	if req.Header.Get("Content-Type") == "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode >= 300 {
		return fmt.Errorf("users: export upload answered %d", res.StatusCode)
	}
	return nil
}

// notifyExportReady mails the link; the file is stored, so a mail failure never fails the export.
func (s *Service) notifyExportReady(ctx context.Context, userID string, expiresAt time.Time) {
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil || u == nil || isPlaceholderEmail(u.Email) {
		return
	}
	err = s.Mail.Send(ctx, "data-export-ready", u.Email, map[string]any{
		"downloadUrl": s.Settings.PublicWebURL + "/app/settings/data",
		"expiresAt":   expiresAt.UTC().Format(time.RFC3339),
		"locale":      string(localeOf(u.Locale)),
	})
	if err != nil {
		s.Log.WarnContext(ctx, "data_export_mail_failed", "userId", userID, "err", err)
	}
}

// exportZip writes README.txt, account.json, consents.json and every ExportSource's files.
func (s *Service) exportZip(ctx context.Context, userID string) ([]byte, error) {
	files, err := s.ownExportFiles(ctx, userID)
	if err != nil {
		return nil, err
	}
	for _, src := range s.ExportSources {
		more, err := src.ExportFiles(ctx, userID)
		if err != nil {
			return nil, err
		}
		files = append(files, more...)
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	write := func(name string, data []byte) error {
		w, err := zw.Create(name)
		if err == nil {
			_, err = w.Write(data)
		}
		return err
	}
	if err := write("README.txt", []byte(exportReadme)); err != nil {
		return nil, err
	}
	for _, f := range files {
		data := f.Body
		if f.JSON != nil {
			if data, err = json.MarshalIndent(f.JSON, "", "  "); err != nil {
				return nil, err
			}
		}
		if err := write(f.Name, data); err != nil {
			return nil, err
		}
	}
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func (s *Service) ownExportFiles(ctx context.Context, userID string) ([]ExportFile, error) {
	u, err := s.Store.FindUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	if u == nil {
		return nil, queue.Permanent(model.ErrNotFound)
	}
	identities, err := s.Store.ListIdentities(ctx, userID)
	if err != nil {
		return nil, err
	}
	consents, err := s.Store.ListConsents(ctx, userID)
	if err != nil {
		return nil, err
	}
	methods := make([]map[string]any, len(identities))
	for i, id := range identities {
		methods[i] = map[string]any{"provider": id.Provider, "email": id.Email, "linkedAt": id.CreatedAt}
	}
	var location any
	if u.Lat != nil && u.Lng != nil {
		location = map[string]any{"lat": *u.Lat, "lng": *u.Lng, "updatedAt": u.LocationUpdatedAt}
	}
	account := map[string]any{
		"id": u.ID, "email": u.Email, "phone": u.Phone, "firstName": u.FirstName, "birthday": dateOnly(u.Birthday),
		"gender": u.Gender, "interestedIn": []string(u.InterestedIn), "locale": u.Locale, "timeZone": u.TimeZone,
		"status": u.Status, "location": location, "createdAt": u.CreatedAt,
		"onboardingCompletedAt": u.OnboardingCompletedAt, "signInMethods": methods,
	}
	accepted := make([]map[string]any, len(consents))
	for i, c := range consents {
		accepted[i] = map[string]any{
			"document": c.Document, "version": c.Version, "acceptedAt": c.AcceptedAt, "platform": c.Platform, "appVersion": c.AppVersion,
		}
	}
	return []ExportFile{{Name: "account.json", JSON: account}, {Name: "consents.json", JSON: accepted}}, nil
}

// RunExportExpiry is the hourly users.export-expiry schedule (ACC-144): expired files are deleted
// from storage; the row stays.
func (s *Service) RunExportExpiry(ctx context.Context, _ []byte) error {
	due, err := s.Store.DueExports(ctx, s.Clock.Now(), 200)
	if err != nil {
		return err
	}
	for _, r := range due {
		if r.StorageKey != nil {
			if err := s.Uploads.Delete(ctx, *r.StorageKey); err != nil {
				return err
			}
		}
		if err := s.Store.MarkExportExpired(ctx, r.ID); err != nil {
			return err
		}
	}
	return nil
}

// deleteExportFiles removes every export file of the member before the purge drops the rows.
func (s *Service) deleteExportFiles(ctx context.Context, userID string) error {
	rows, err := s.Store.ExportsOf(ctx, userID)
	if err != nil {
		return err
	}
	for _, r := range rows {
		if r.StorageKey != nil {
			if err := s.Uploads.Delete(ctx, *r.StorageKey); err != nil {
				return err
			}
		}
	}
	return nil
}
