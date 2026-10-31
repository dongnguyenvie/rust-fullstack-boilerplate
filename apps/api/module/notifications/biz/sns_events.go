package biz

import (
	"encoding/json"
	"strings"

	"api/module/notifications/model"
)

// SNSEnvelope is the SNS HTTP(S) envelope
// (https://docs.aws.amazon.com/sns/latest/dg/sns-message-and-json-formats.html).
type SNSEnvelope struct {
	Type             string `json:"Type"`
	MessageID        string `json:"MessageId"`
	TopicArn         string `json:"TopicArn"`
	Message          string `json:"Message"`
	Timestamp        string `json:"Timestamp"`
	Signature        string `json:"Signature"`
	SignatureVersion string `json:"SignatureVersion"`
	SigningCertURL   string `json:"SigningCertURL"`
	Subject          string `json:"Subject"`
	Token            string `json:"Token"`
	SubscribeURL     string `json:"SubscribeURL"`
}

type sesEvent struct {
	NotificationType string `json:"notificationType"`
	EventType        string `json:"eventType"`
	Mail             struct {
		CommonHeaders struct {
			MessageID string `json:"messageId"`
		} `json:"commonHeaders"`
	} `json:"mail"`
	Bounce struct {
		BounceType       string `json:"bounceType"`
		BouncedRecipient []struct {
			EmailAddress string `json:"emailAddress"`
		} `json:"bouncedRecipients"`
	} `json:"bounce"`
	Complaint struct {
		ComplainedRecipients []struct {
			EmailAddress string `json:"emailAddress"`
		} `json:"complainedRecipients"`
	} `json:"complaint"`
}

// SNSEvents maps a Notification to provider events: permanent bounces, complaints and opens;
// everything else (transient bounce, delivery, send) maps to nothing.
func SNSEvents(e SNSEnvelope) []model.ProviderEvent {
	var ses sesEvent
	if err := json.Unmarshal([]byte(e.Message), &ses); err != nil {
		return nil
	}
	kind := ses.EventType
	if kind == "" {
		kind = ses.NotificationType
	}
	id := strings.TrimSpace(ses.Mail.CommonHeaders.MessageID)
	if id != "" && !strings.HasPrefix(id, "<") {
		id = "<" + id + ">"
	}
	var out []model.ProviderEvent
	switch kind {
	case "Bounce":
		if ses.Bounce.BounceType != "Permanent" {
			return nil
		}
		for _, r := range ses.Bounce.BouncedRecipient {
			if a := strings.TrimSpace(r.EmailAddress); a != "" {
				out = append(out, model.ProviderEvent{Type: "bounce", Email: a, MessageID: id})
			}
		}
	case "Complaint":
		for _, r := range ses.Complaint.ComplainedRecipients {
			if a := strings.TrimSpace(r.EmailAddress); a != "" {
				out = append(out, model.ProviderEvent{Type: "complaint", Email: a, MessageID: id})
			}
		}
	case "Open":
		if id != "" {
			out = append(out, model.ProviderEvent{Type: "open", MessageID: id})
		}
	}
	return out
}
