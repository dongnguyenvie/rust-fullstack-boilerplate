package biz

import (
	"context"
	"encoding/json"

	"api/component/queue"
	"api/module/support/model"
)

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

// mails queues the mails of support requests: every method enqueues and returns, so a request
// never waits on SMTP and a queue hiccup is logged rather than failing a saved request.
type mails struct{ d Deps }

// requestReceived queues the inbox copy for staff and the acknowledgement for the requester.
func (m mails) requestReceived(ctx context.Context, r model.Request, requesterEmail string) {
	if m.d.InboxEmail != "" {
		m.enqueue(ctx, model.MailJob{Template: "support-request-received", To: m.d.InboxEmail, Data: map[string]any{
			"audience": "inbox", "category": string(r.Category), "message": r.Message,
			"appVersion": str(r.AppVersion), "platform": str(r.Platform), "requestLocale": str(r.Locale),
			"requesterEmail": requesterEmail, "adminUrl": m.d.AdminURL,
		}})
	} else {
		m.d.Log.Warn("SUPPORT_INBOX_EMAIL is not set; support request not mailed to the inbox")
	}
	if requesterEmail != "" {
		m.enqueue(ctx, model.MailJob{Template: "support-request-received", To: requesterEmail, Data: map[string]any{
			"audience": "member", "category": string(r.Category), "message": r.Message, "locale": locale(r.Locale),
		}})
	}
}

// reply queues the admin's note to the requester in their language.
func (m mails) reply(ctx context.Context, to, note, original string, loc *string) {
	m.enqueue(ctx, model.MailJob{Template: "support-request-reply", To: to, Data: map[string]any{
		"note": note, "originalMessage": original, "locale": locale(loc),
	}})
}

func (m mails) enqueue(ctx context.Context, j model.MailJob) {
	payload, err := json.Marshal(j)
	if err == nil {
		_, err = m.d.Jobs.Enqueue(ctx, model.JobMail, payload)
	}
	if err != nil {
		m.d.Log.ErrorContext(ctx, "could not queue support mail", "template", j.Template, "err", err)
	}
}

// SendMail is the JobMail handler.
type SendMail struct{ d Deps }

// NewSendMail returns the use case.
func NewSendMail(d Deps) *SendMail { return &SendMail{d: d} }

// Run sends the mail of one job.
func (u *SendMail) Run(ctx context.Context, job queue.Job) error {
	var j model.MailJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return u.d.Mail.Send(ctx, j.Template, j.To, j.Data)
}
