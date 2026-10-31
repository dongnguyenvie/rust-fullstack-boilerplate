package biz

import (
	"regexp"
	"strings"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"
)

var (
	spaceRuns    = regexp.MustCompile(`[^\S\n]+`)
	spacedLines  = regexp.MustCompile(` *\n *`)
	blankRuns    = regexp.MustCompile(`\n{3,}`)
	doubleBreaks = regexp.MustCompile(`\n{2,}`)
)

// cleanText trims and collapses whitespace runs (newlines kept, at most one blank line); an empty
// result is nil.
func cleanText(raw *string) *string {
	if raw == nil {
		return nil
	}
	v := norm.NFC.String(*raw)
	v = spaceRuns.ReplaceAllString(v, " ")
	v = spacedLines.ReplaceAllString(v, "\n")
	v = blankRuns.ReplaceAllString(v, "\n\n")
	v = strings.TrimSpace(v)
	if v == "" {
		return nil
	}
	return &v
}

func runeLen(s string) int { return utf8.RuneCountInString(s) }

// Contact-info rules (PRO-70..74), the Go port of packages/core findContactInfo. The core
// patterns with lookaheads (bare domain, spaced @ handle, strict platform word) are matched here
// without them and the lookahead is checked in code (RE2 has none).
const (
	ruleEmail        = "EMAIL"
	ruleLink         = "LINK"
	rulePhone        = "PHONE"
	ruleSocialHandle = "SOCIAL_HANDLE"
)

var (
	linkTLDs          = `com|net|org|io|me|co|vn|app|link|ly|gg|xyz`
	socialWords       = `instagram|insta|ig|snapchat|snap|sc|tiktok|telegram|tele|zalo|facebook|fb|whatsapp|wa|line|kakao|wechat`
	strictSocialWords = `instagram|insta|ig|snapchat|tiktok|telegram|zalo|facebook|fb|whatsapp|kakao|wechat`

	reEmail           = regexp.MustCompile(`[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}`)
	reLink            = regexp.MustCompile(`https?://|www\.`)
	reBareDomain      = regexp.MustCompile(`[a-z0-9-]+\.(` + linkTLDs + `)([^a-z0-9]|$)`)
	rePhoneSeparators = regexp.MustCompile(`[\s.\-()+/]`)
	rePhone           = regexp.MustCompile(`\d{8,}`)
	reAtHandle        = regexp.MustCompile(`@[a-z0-9._]{3,}`)
	reSpacedAt        = regexp.MustCompile(`(^|\s)@ ([a-z0-9._]{3,})`)
	reSocialWord      = regexp.MustCompile(`(^|[^a-z0-9])(` + socialWords + `) ?[:@-] ?[a-z0-9._]+`)
	reStrictSocial    = regexp.MustCompile(`(^|[^a-z0-9])(` + strictSocialWords + `) ([a-z0-9._]{3,})`)
	reSpacedHandleish = regexp.MustCompile(`[._]|[a-z][a-z0-9._]*\d`)
	reStrictHandleish = regexp.MustCompile(`[0-9._]`)
	reMarks           = regexp.MustCompile(`\p{M}+`)
	reDot             = regexp.MustCompile(`[(\[{]\s*dot\s*[)\]}]|\s+dot\s+`)
	reAt              = regexp.MustCompile(`[(\[{]\s*at\s*[)\]}]`)
	reAroundDot       = regexp.MustCompile(`\s*\.\s*`)
	reAroundAt        = regexp.MustCompile(`\s*@\s*`)
	reSpaces          = regexp.MustCompile(`\s+`)
)

func normalizeForTextRules(text string) string {
	s := strings.ToLower(norm.NFKC.String(text))
	s = norm.NFD.String(s)
	s = reMarks.ReplaceAllString(s, "")
	s = strings.ReplaceAll(s, "đ", "d")
	s = reDot.ReplaceAllString(s, ".")
	s = reAt.ReplaceAllString(s, "@")
	s = reAroundDot.ReplaceAllString(s, ".")
	s = reSpaces.ReplaceAllString(s, " ")
	return strings.TrimSpace(s)
}

// anyGroup reports a match of re whose capture group g satisfies ok.
func anyGroup(re *regexp.Regexp, s string, g int, ok func(string) bool) bool {
	for _, m := range re.FindAllStringSubmatch(s, -1) {
		if ok(m[g]) {
			return true
		}
	}
	return false
}

// findContactInfo is the first contact-info rule text breaks, or "" when it is clean.
func findContactInfo(text string) string {
	s := normalizeForTextRules(text)
	if s == "" {
		return ""
	}
	// PRO-72 before links: an email also contains a domain. `john @ gmail.com` is an email.
	if reEmail.MatchString(reAroundAt.ReplaceAllString(s, "@")) {
		return ruleEmail
	}
	if reLink.MatchString(s) || reBareDomain.MatchString(s) {
		return ruleLink
	}
	if rePhone.MatchString(rePhoneSeparators.ReplaceAllString(s, "")) {
		return rulePhone
	}
	if reAtHandle.MatchString(s) ||
		anyGroup(reSpacedAt, s, 2, reSpacedHandleish.MatchString) ||
		reSocialWord.MatchString(s) ||
		anyGroup(reStrictSocial, s, 3, reStrictHandleish.MatchString) {
		return ruleSocialHandle
	}
	return ""
}
