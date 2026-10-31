package model

// JobMail is the queue job that sends one support mail.
const JobMail = "support.mail"

// MailJob is the payload of JobMail.
type MailJob struct {
	Template string         `json:"template"`
	To       string         `json:"to"`
	Data     map[string]any `json:"data"`
}
