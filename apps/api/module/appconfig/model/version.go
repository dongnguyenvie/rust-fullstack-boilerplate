package model

import (
	"regexp"
	"strconv"
	"strings"
)

// SemverPattern is `major.minor.patch`.
var SemverPattern = regexp.MustCompile(`^\d+\.\d+\.\d+$`)

var versionPrefix = regexp.MustCompile(`^(\d+)\.(\d+)\.(\d+)`)

func parseVersion(v string) ([3]int, bool) {
	m := versionPrefix.FindStringSubmatch(strings.TrimSpace(v))
	if m == nil {
		return [3]int{}, false
	}
	var out [3]int
	for i := range out {
		out[i], _ = strconv.Atoi(m[i+1])
	}
	return out, true
}

// IsBelow reports whether version is strictly below target, ignoring any suffix (APP-24). An
// unparsable side never counts as outdated (fail-open, APP-27).
func IsBelow(version string, target *string) bool {
	if target == nil {
		return false
	}
	a, ok1 := parseVersion(version)
	b, ok2 := parseVersion(*target)
	if !ok1 || !ok2 {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return a[i] < b[i]
		}
	}
	return false
}
