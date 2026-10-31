// Command checkmigrations enforces ENG-550 on apps/api/migrations:
//
//   - every file is <YYYYMMDDHHMMSS>_<module>_<what>.sql (a real UTC time, lowercase words joined
//     by `_`), the baseline is <timestamp>_baseline.sql and sorts first;
//   - both `-- +goose Up` and `-- +goose Down` are present;
//   - no two files share a timestamp;
//   - a migration already on origin/master is not edited, renamed or deleted (git diff against
//     origin/master; skipped with a warning when git or the remote ref is unavailable).
package main

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"api/tools/internal/repo"
	"api/tools/internal/report"
)

const (
	name       = "check:migrations"
	baseRef    = "origin/master"
	migrations = "apps/api/migrations"
)

var file = regexp.MustCompile(`^(\d{14})_([a-z0-9]+(?:_[a-z0-9]+)*)\.sql$`)

func main() {
	root, err := repo.Root()
	if err != nil {
		report.Fatal(name, err)
	}
	dir := filepath.Join(root, migrations)
	entries, err := os.ReadDir(dir)
	if err != nil {
		report.Fatal(name, err)
	}
	r := report.New(name)
	byStamp := map[string][]string{}
	var names []string
	for _, e := range entries {
		if e.IsDir() || e.Name() == ".gitkeep" {
			if e.IsDir() {
				r.Failf("%s: a folder, migrations are .sql files", e.Name())
			}
			continue
		}
		m := file.FindStringSubmatch(e.Name())
		if m == nil {
			r.Failf("%s: name is not <YYYYMMDDHHMMSS>_<module>_<what>.sql in lowercase snake_case", e.Name())
			continue
		}
		if _, err := time.Parse("20060102150405", m[1]); err != nil {
			r.Failf("%s: %s is not a date and time", e.Name(), m[1])
		}
		if !strings.Contains(m[2], "_") && m[2] != "baseline" {
			r.Failf("%s: name needs <module>_<what> (only the baseline is a single word)", e.Name())
		}
		body, err := os.ReadFile(filepath.Join(dir, e.Name())) //nolint:gosec // a repo-local check reads fixed paths
		if err != nil {
			report.Fatal(name, err)
		}
		for _, marker := range []string{"-- +goose Up", "-- +goose Down"} {
			if !strings.Contains(string(body), marker) {
				r.Failf("%s: no `%s`", e.Name(), marker)
			}
		}
		byStamp[m[1]] = append(byStamp[m[1]], e.Name())
		names = append(names, e.Name())
	}
	for stamp, fs := range byStamp {
		if len(fs) > 1 {
			r.Failf("timestamp %s is used by %s", stamp, strings.Join(fs, ", "))
		}
	}
	sort.Strings(names)
	var baselines []string
	for _, n := range names {
		if strings.HasSuffix(n, "_baseline.sql") {
			baselines = append(baselines, n)
		}
	}
	switch {
	case len(baselines) != 1:
		r.Failf("expected one <timestamp>_baseline.sql, found %d", len(baselines))
	case names[0] != baselines[0]:
		r.Failf("%s sorts before %s: the baseline comes first", names[0], baselines[0])
	}

	checkPublished(r, root)
	r.Exit(fmt.Sprintf("%d migration(s), unique timestamps, baseline first", len(names)))
}

// git runs `git -C root args...`.
func git(root string, args ...string) *exec.Cmd {
	return exec.CommandContext(context.Background(), "git", append([]string{"-C", root}, args...)...) //nolint:gosec // fixed program, repo-local arguments
}

// checkPublished fails on a change to a migration file that already exists on origin/master.
func checkPublished(r *report.Report, root string) {
	if git(root, "rev-parse", "--verify", "--quiet", baseRef).Run() != nil {
		r.Warnf("%s not found: skipped the check for edited published migrations", baseRef)
		return
	}
	out, err := git(root, "diff", "--name-status", "--no-renames", baseRef+"...HEAD", "--", migrations).Output()
	if err != nil {
		r.Warnf("git diff failed (%v): skipped the check for edited published migrations", err)
		return
	}
	// The working tree too: an edit not committed yet.
	dirty, _ := git(root, "diff", "--name-status", "--no-renames", "HEAD", "--", migrations).Output()
	for _, line := range strings.Split(string(out)+string(dirty), "\n") {
		status, path, ok := strings.Cut(strings.TrimSpace(line), "\t")
		if !ok || status == "A" {
			continue
		}
		if git(root, "cat-file", "-e", baseRef+":"+path).Run() == nil {
			r.Failf("%s: already on %s and was changed (%s); add a new migration instead (ENG-400)", filepath.Base(path), baseRef, status)
		}
	}
}
