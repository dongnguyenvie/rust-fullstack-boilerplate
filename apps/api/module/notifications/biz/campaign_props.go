package biz

import (
	"net/url"
	"strings"

	"api/component/mailer/templates"
	"api/module/notifications/model"
)

func queryEscape(s string) string { return url.QueryEscape(s) }

func deref(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

// campaignProps are the template data of a campaign in one locale (MKT-7, MKT-10): the localized
// copy with `{firstName}` filled in, and the unsubscribe page link.
func campaignProps(cfg Config, c model.Campaign, locale, firstName, unsubToken string) templates.Data {
	vi := locale == "vi"
	pick := func(en, vn string) string {
		if vi {
			return vn
		}
		return en
	}
	name := strings.TrimSpace(firstName)
	if name == "" {
		name = map[bool]string{true: "bạn", false: "there"}[vi]
	}
	fill := func(t string) string { return strings.ReplaceAll(t, "{firstName}", name) }
	subject := pick(c.SubjectEn, c.SubjectVi)
	preview := pick(c.PreviewEn, c.PreviewVi)
	if preview == "" {
		preview = subject
	}
	prefix := ""
	if vi {
		prefix = "/vi"
	}
	return templates.Data{
		"locale": map[bool]string{true: "vi", false: "en"}[vi], "subject": fill(subject), "preview": fill(preview),
		"body":     strings.TrimSpace(fill(pick(c.BodyEn, c.BodyVi))),
		"ctaLabel": pick(deref(c.CtaLabelEn), deref(c.CtaLabelVi)), "ctaUrl": deref(c.CtaURL),
		"unsubscribeUrl": strings.TrimRight(cfg.PublicWebURL, "/") + prefix + "/unsubscribe?token=" + queryEscape(unsubToken),
	}
}
