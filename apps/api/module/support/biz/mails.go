package biz

import (
	"context"
	"encoding/json"
	"log/slog"
	"strings"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/module/support/model"
)

// JobMail is the queue job that sends one support mail.
const JobMail = "support.mail"

type mailJob struct {
	Template string         `json:"template"`
	To       string         `json:"to"`
	Data     map[string]any `json:"data"`
}

// Mails queues the mails of support requests: every method enqueues and returns, so a request
// never waits on SMTP and a queue hiccup is logged rather than failing a saved request.
type Mails struct {
	jobs     queue.Enqueuer
	mail     *templates.Mailer
	inbox    string
	adminURL string
	log      *slog.Logger
}

// NewMails returns the mail producer and consumer (SUPPORT_INBOX_EMAIL, PUBLIC_WEB_URL).
func NewMails(jobs queue.Enqueuer, mail *templates.Mailer, inbox, webURL string, log *slog.Logger) *Mails {
	return &Mails{jobs: jobs, mail: mail, inbox: inbox, adminURL: strings.TrimRight(webURL, "/") + "/admin/support", log: log}
}

func locale(v *string) string {
	if v != nil && *v == "vi" {
		return "vi"
	}
	return "en"
}

func str(v *string) string {
	if v == nil {
		return ""
	}
	return *v
}

// RequestReceived queues the inbox copy for staff and the acknowledgement for the requester.
func (m *Mails) RequestReceived(ctx context.Context, r model.Request, requesterEmail string) {
	if m.inbox != "" {
		m.enqueue(ctx, mailJob{Template: "support-request-received", To: m.inbox, Data: map[string]any{
			"audience": "inbox", "category": string(r.Category), "message": r.Message,
			"appVersion": str(r.AppVersion), "platform": str(r.Platform), "requestLocale": str(r.Locale),
			"requesterEmail": requesterEmail, "adminUrl": m.adminURL,
		}})
	} else {
		m.log.Warn("SUPPORT_INBOX_EMAIL is not set; support request not mailed to the inbox")
	}
	if requesterEmail != "" {
		m.enqueue(ctx, mailJob{Template: "support-request-received", To: requesterEmail, Data: map[string]any{
			"audience": "member", "category": string(r.Category), "message": r.Message, "locale": locale(r.Locale),
		}})
	}
}

// Reply queues the admin's note to the requester in their language.
func (m *Mails) Reply(ctx context.Context, to, note, original string, loc *string) {
	m.enqueue(ctx, mailJob{Template: "support-request-reply", To: to, Data: map[string]any{
		"note": note, "originalMessage": original, "locale": locale(loc),
	}})
}

func (m *Mails) enqueue(ctx context.Context, j mailJob) {
	payload, err := json.Marshal(j)
	if err == nil {
		_, err = m.jobs.Enqueue(ctx, JobMail, payload)
	}
	if err != nil {
		m.log.ErrorContext(ctx, "could not queue support mail", "template", j.Template, "err", err)
	}
}

// Handle is the JobMail handler.
func (m *Mails) Handle(ctx context.Context, job queue.Job) error {
	var j mailJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return m.mail.Send(ctx, j.Template, j.To, j.Data)
}
