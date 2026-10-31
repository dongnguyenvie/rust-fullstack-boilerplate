// Command checkuserdata enforces ENG-129: every table of migrations/ that holds a member-reference
// column is listed in the member-data registry module/users/registry.go, and every listed table
// exists. A registry entry names its table in a `Table: "<name>"` field. Until the users module
// lands the registry is absent: the check then warns and passes.
package main

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"

	"api/tools/internal/repo"
	"api/tools/internal/report"
)

const name = "check:user-data"

var (
	createTable = regexp.MustCompile(`(?is)CREATE TABLE (?:IF NOT EXISTS )?(?:"?public"?\.)?"?(\w+)"?\s*\((.*?)\n\);`)
	dropTable   = regexp.MustCompile(`(?i)DROP TABLE (?:IF EXISTS )?(?:"?public"?\.)?"?(\w+)"?`)
	addColumn   = regexp.MustCompile(`(?i)ALTER TABLE (?:ONLY )?(?:"?public"?\.)?"?(\w+)"? ADD COLUMN (?:IF NOT EXISTS )?"?(\w+)"?\s+UUID`)
	uuidColumn  = regexp.MustCompile(`(?m)^\s*"?(\w+)"?\s+UUID\b`)
	// A uuid column that points at a member: `user_id`, `owner_user_id`, `swiper_id`, ...
	memberColumn = regexp.MustCompile(`^(user_id|\w+_user_id|owner_id|(swiper|target|blocker|blocked|reporter|reported|viewer|candidate|inviter|invitee|caller|callee|sender|user_low|user_high)_id)$`)
	registryRow  = regexp.MustCompile(`Table:\s*"(\w+)"`)
)

func main() {
	root, err := repo.Root()
	if err != nil {
		report.Fatal(name, err)
	}
	api := repo.API(root)
	tables := memberTables(api)

	r := report.New(name)
	src, err := os.ReadFile(filepath.Join(api, "module", "users", "registry.go")) //nolint:gosec // a repo-local check reads fixed paths
	if os.IsNotExist(err) {
		r.Warnf("no registry (module/users/registry.go): %d table(s) hold member ids, nothing checked yet", countMember(tables))
		r.Exit("no registry")
		return
	}
	if err != nil {
		report.Fatal(name, err)
	}
	listed := map[string]bool{}
	for _, m := range registryRow.FindAllSubmatch(src, -1) {
		listed[string(m[1])] = true
	}
	for _, t := range sortedKeys(tables) {
		if len(tables[t]) > 0 && !listed[t] {
			r.Failf("table %s holds member ids (%s) but is not in module/users/registry.go", t, strings.Join(tables[t], ", "))
		}
	}
	for _, t := range sortedKeys(listed) {
		if _, ok := tables[t]; !ok {
			r.Failf("registry lists %s, which is not a table of migrations/", t)
		}
	}
	r.Exit(fmt.Sprintf("%d table(s), %d listed", len(tables), len(listed)))
}

// memberTables returns every table the migrations leave in place with its member-reference columns.
func memberTables(api string) map[string][]string {
	files, err := filepath.Glob(filepath.Join(api, "migrations", "*.sql"))
	if err != nil {
		report.Fatal(name, err)
	}
	sort.Strings(files)
	tables := map[string][]string{}
	for _, f := range files {
		b, err := os.ReadFile(f) //nolint:gosec // a repo-local check reads fixed paths
		if err != nil {
			report.Fatal(name, err)
		}
		up, _, _ := strings.Cut(string(b), "-- +goose Down")
		for _, m := range createTable.FindAllStringSubmatch(up, -1) {
			tables[m[1]] = nil
			for _, c := range uuidColumn.FindAllStringSubmatch(m[2], -1) {
				if memberColumn.MatchString(c[1]) {
					tables[m[1]] = append(tables[m[1]], c[1])
				}
			}
		}
		for _, m := range addColumn.FindAllStringSubmatch(up, -1) {
			if _, ok := tables[m[1]]; ok && memberColumn.MatchString(m[2]) {
				tables[m[1]] = append(tables[m[1]], m[2])
			}
		}
		for _, m := range dropTable.FindAllStringSubmatch(up, -1) {
			delete(tables, m[1])
		}
	}
	return tables
}

func countMember(tables map[string][]string) int {
	n := 0
	for _, cols := range tables {
		if len(cols) > 0 {
			n++
		}
	}
	return n
}

func sortedKeys[V any](m map[string]V) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}
