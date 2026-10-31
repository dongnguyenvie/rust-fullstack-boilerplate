package biz

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"

	"api/module/users/model"
)

var firstNamePattern = regexp.MustCompile(`^[\p{L}\p{M}][\p{L}\p{M} '-]*$`)

// cleanFirstName is PRO-3: 1–30 characters after trimming; letters, spaces, `-`, `'`; then the
// contact-info rules (PRO-70).
func cleanFirstName(raw string) (string, error) {
	name := norm.NFC.String(strings.Join(strings.Fields(raw), " "))
	n := utf8.RuneCountInString(name)
	if n < 1 || n > model.FirstNameMax || !firstNamePattern.MatchString(name) {
		return "", model.ErrInvalidFirstName
	}
	if hasSocialHandle(name) {
		return "", model.ErrTextContactInfo.WithExtra("field", "firstName").WithExtra("rule", "SOCIAL_HANDLE")
	}
	return name, nil
}

// socialWords are the PRO-73 platform words that, followed by `:`, `@` or `-` and a handle, count
// as a social handle.
var socialWords = []string{
	"instagram", "insta", "ig", "snapchat", "snap", "sc", "tiktok", "telegram", "tele", "zalo",
	"facebook", "fb", "whatsapp", "wa", "line", "kakao", "wechat",
}

var socialWordHandle = regexp.MustCompile(`(^|[^a-z0-9])(` + strings.Join(socialWords, "|") + `) ?[:@-] ?[a-z0-9._]+`)

// hasSocialHandle is the part of packages/core findContactInfo a valid first name can break:
// the pattern above leaves no digit, `@`, `.`, `:` or `/`, so only `<platform>-<handle>` remains.
func hasSocialHandle(text string) bool {
	var b strings.Builder
	for _, r := range norm.NFD.String(norm.NFKC.String(strings.ToLower(text))) {
		if unicode.Is(unicode.Mn, r) {
			continue
		}
		if r == 'đ' {
			r = 'd'
		}
		b.WriteRune(r)
	}
	return socialWordHandle.MatchString(strings.Join(strings.Fields(b.String()), " "))
}
