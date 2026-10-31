package biz

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"api/component/queue"
	"api/internal/enum"
	"api/module/users/model"
)

// BuildDataExportStore is what building the export needs from storage.
type BuildDataExportStore interface {
	MyAccountStore
	FindExport(ctx context.Context, id string) (*model.DataExport, error)
	MarkExportReady(ctx context.Context, id string, readyAt, expiresAt time.Time, key, bucket string, size int64) error
	MarkExportFailed(ctx context.Context, id string) error
	// FindUsers returns the users among ids (one query), for the first names.
	FindUsers(ctx context.Context, ids []string) ([]model.User, error)
}

const exportReadme = `Boilerplate: a copy of your personal data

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

// BuildDataExport is the users.build-data-export job: builds the ZIP, stores it, marks the row
// ready and mails the link (ACC-141, ACC-142). When the last attempt fails the member can ask
// again at once (ACC-144).
type BuildDataExport struct {
	store BuildDataExportStore
	d     Deps
	files memberFiles
}

// NewBuildDataExport returns the use case.
func NewBuildDataExport(store BuildDataExportStore, d Deps) *BuildDataExport {
	return &BuildDataExport{store: store, d: d, files: memberFiles{store: store, d: d}}
}

// Run builds the export of the job payload.
func (u *BuildDataExport) Run(ctx context.Context, job queue.Job, maxAttempts int) error {
	var j exportJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	err := u.build(ctx, j.ExportID)
	if err != nil && (job.Attempt >= maxAttempts || queue.IsPermanent(err)) {
		if ferr := u.store.MarkExportFailed(ctx, j.ExportID); ferr != nil {
			u.d.Log.WarnContext(ctx, "users: export not marked failed", "exportId", j.ExportID, "err", ferr)
		}
	}
	return err
}

func (u *BuildDataExport) build(ctx context.Context, exportID string) error {
	r, err := u.store.FindExport(ctx, exportID)
	if err != nil {
		return err
	}
	// Already done (retry after the mail step) or gone (account purged): nothing to build.
	if r == nil || r.Status != string(enum.DataExportStatusPending) {
		return nil
	}
	body, err := u.zip(ctx, r.UserID)
	if err != nil {
		return err
	}
	key := "exports/" + r.UserID + "/" + exportID + ".zip"
	if err := u.putObject(ctx, key, "application/zip", body); err != nil {
		return err
	}
	readyAt := u.d.Clock.Now()
	expiresAt := readyAt.Add(model.ExportTTL)
	if err := u.store.MarkExportReady(ctx, exportID, readyAt, expiresAt, key, u.d.Uploads.Bucket(), int64(len(body))); err != nil {
		return err
	}
	u.notifyReady(ctx, r.UserID, expiresAt)
	u.d.Log.InfoContext(ctx, "data_export_ready", "exportId", exportID, "bytes", len(body))
	return nil
}

// putObject uploads through a presigned PUT (the upload provider has no server-side put).
func (u *BuildDataExport) putObject(ctx context.Context, key, contentType string, body []byte) error {
	put, err := u.d.Uploads.PresignPut(ctx, key, contentType, int64(len(body)), 10*time.Minute)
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

// notifyReady mails the link; the file is stored, so a mail failure never fails the export.
func (u *BuildDataExport) notifyReady(ctx context.Context, userID string, expiresAt time.Time) {
	m, err := u.store.FindUser(ctx, userID)
	if err != nil || m == nil || isPlaceholderEmail(m.Email) {
		return
	}
	err = u.d.Mail.Send(ctx, "data-export-ready", m.Email, map[string]any{
		"downloadUrl": u.d.Settings.PublicWebURL + "/app/settings/data",
		"expiresAt":   expiresAt.UTC().Format(time.RFC3339),
		"locale":      string(localeOf(m.Locale)),
	})
	if err != nil {
		u.d.Log.WarnContext(ctx, "data_export_mail_failed", "userId", userID, "err", err)
	}
}

// zip writes README.txt and every file of the member (account.json, consents.json, the modules').
func (u *BuildDataExport) zip(ctx context.Context, userID string) ([]byte, error) {
	files, err := u.files.all(ctx, userID)
	if err != nil {
		return nil, err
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
