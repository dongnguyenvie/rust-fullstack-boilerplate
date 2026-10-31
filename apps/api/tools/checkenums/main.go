// Command checkenums enforces ENG-574: the API mirrors packages/core in Go and the values agree.
//
//   - every file of internal/enum that starts with "Code mirrored from packages/core/src/enums/<f>"
//     declares exactly the enums of that TypeScript file, each with the same set of string values;
//   - every error code of common/apperror/codes.go is a value of ErrorCode in
//     packages/core/src/constants/error-code.constant.ts.
package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"

	"api/tools/internal/repo"
	"api/tools/internal/report"
)

const name = "check:enums"

var (
	mirrorHeader = regexp.MustCompile(`(?m)^// Code mirrored from (packages/core/src/enums/[\w.-]+\.ts)`)
	tsEnum       = regexp.MustCompile(`(?s)export enum (\w+) \{(.*?)\n\}`)
	tsMember     = regexp.MustCompile(`(?m)^\s*(\w+)\s*=\s*('[^']*'|\d+|\w+\.\w+)\s*,?\s*(?://.*)?$`)
	tsErrorCode  = regexp.MustCompile(`(?s)export const ErrorCode = \{(.*?)\n\} as const`)
	tsCodeEntry  = regexp.MustCompile(`(?m)^\s*(\w+):\s*'(\w+)'`)
)

func main() {
	root, err := repo.Root()
	if err != nil {
		report.Fatal(name, err)
	}
	api := repo.API(root)
	r := report.New(name)
	mirrors := checkEnums(r, root, filepath.Join(api, "internal", "enum"))
	codes := checkErrorCodes(r, root, filepath.Join(api, "common", "apperror", "codes.go"))
	r.Exit(fmt.Sprintf("%d enum(s) and %d error code(s) match packages/core", mirrors, codes))
}

// checkEnums compares every mirrored file of dir with its TypeScript source; it returns the number
// of enums compared.
func checkEnums(r *report.Report, root, dir string) int {
	files, err := filepath.Glob(filepath.Join(dir, "*.go"))
	if err != nil {
		report.Fatal(name, err)
	}
	refs := coreMembers(root)
	total := 0
	for _, file := range files {
		src, err := os.ReadFile(file) //nolint:gosec // a repo-local check reads fixed paths
		if err != nil {
			report.Fatal(name, err)
		}
		m := mirrorHeader.FindSubmatch(src)
		if m == nil {
			continue
		}
		rel := filepath.Base(file)
		ts, err := os.ReadFile(filepath.Join(root, string(m[1]))) //nolint:gosec // a repo-local check reads fixed paths
		if err != nil {
			r.Failf("%s: source %s: %v", rel, m[1], err)
			continue
		}
		want := map[string][]string{}
		for _, e := range tsEnum.FindAllSubmatch(ts, -1) {
			var values []string
			for _, v := range tsMember.FindAllSubmatch(e[2], -1) {
				values = append(values, memberValue(string(v[2]), refs))
			}
			want[string(e[1])] = sorted(values)
		}
		got := goEnums(r, file, src)
		for _, n := range sortedKeys(want) {
			total++
			switch g, ok := got[n]; {
			case !ok:
				r.Failf("%s: enum %s of %s is not mirrored", rel, n, m[1])
			case !slices.Equal(g, want[n]):
				r.Failf("%s: %s values differ: Go %v, core %v", rel, n, g, want[n])
			}
		}
		for _, n := range sortedKeys(got) {
			if _, ok := want[n]; !ok {
				r.Failf("%s: %s is not an enum of %s", rel, n, m[1])
			}
		}
	}
	return total
}

// coreMembers maps `Enum.MEMBER` to its value for every enum of packages/core/src/enums, so a
// member defined as another enum's member (`TERMS = LegalDocumentType.TERMS`) resolves.
func coreMembers(root string) map[string]string {
	files, err := filepath.Glob(filepath.Join(root, "packages/core/src/enums/*.enum.ts"))
	if err != nil {
		report.Fatal(name, err)
	}
	refs := map[string]string{}
	for _, file := range files {
		ts, err := os.ReadFile(file) //nolint:gosec // a repo-local check reads fixed paths
		if err != nil {
			report.Fatal(name, err)
		}
		for _, e := range tsEnum.FindAllSubmatch(ts, -1) {
			for _, v := range tsMember.FindAllSubmatch(e[2], -1) {
				if val := string(v[2]); !strings.Contains(val, ".") || strings.HasPrefix(val, "'") {
					refs[string(e[1])+"."+string(v[1])] = memberValue(val, nil)
				}
			}
		}
	}
	return refs
}

// memberValue is the value of a TypeScript enum member initializer: a quoted string, a number or
// a reference to another enum's member.
func memberValue(raw string, refs map[string]string) string {
	if strings.HasPrefix(raw, "'") {
		return strings.Trim(raw, "'")
	}
	if v, ok := refs[raw]; ok {
		return v
	}
	return raw
}

// goEnums returns, per named string type of the file, the sorted values of its typed constants.
func goEnums(r *report.Report, file string, src []byte) map[string][]string {
	f, err := parser.ParseFile(token.NewFileSet(), file, src, 0)
	if err != nil {
		report.Fatal(name, err)
	}
	types := map[string]bool{}
	out := map[string][]string{}
	for _, decl := range f.Decls {
		gd, ok := decl.(*ast.GenDecl)
		if !ok {
			continue
		}
		for _, spec := range gd.Specs {
			switch s := spec.(type) {
			case *ast.TypeSpec:
				if id, ok := s.Type.(*ast.Ident); ok && (id.Name == "string" || id.Name == "int") {
					types[s.Name.Name] = true
					out[s.Name.Name] = nil
				}
			case *ast.ValueSpec:
				id, ok := s.Type.(*ast.Ident)
				if !ok || len(s.Values) != 1 {
					continue
				}
				lit, ok := s.Values[0].(*ast.BasicLit)
				if !ok {
					continue
				}
				v := lit.Value
				if lit.Kind == token.STRING {
					v, _ = strconv.Unquote(lit.Value)
				}
				out[id.Name] = append(out[id.Name], v)
			}
		}
	}
	for n := range out {
		if !types[n] {
			delete(out, n)
			continue
		}
		out[n] = sorted(out[n])
	}
	return out
}

// checkErrorCodes returns the number of Go error codes found; each must exist in core.
func checkErrorCodes(r *report.Report, root, codesFile string) int {
	ts, err := os.ReadFile(filepath.Join(root, "packages/core/src/constants/error-code.constant.ts")) //nolint:gosec // a repo-local check reads fixed paths
	if err != nil {
		report.Fatal(name, err)
	}
	block := tsErrorCode.FindSubmatch(ts)
	if block == nil {
		r.Failf("ErrorCode not found in error-code.constant.ts")
		return 0
	}
	core := map[string]bool{}
	for _, e := range tsCodeEntry.FindAllSubmatch(block[1], -1) {
		core[string(e[2])] = true
	}
	src, err := os.ReadFile(codesFile) //nolint:gosec // a repo-local check reads fixed paths
	if err != nil {
		report.Fatal(name, err)
	}
	f, err := parser.ParseFile(token.NewFileSet(), codesFile, src, 0)
	if err != nil {
		report.Fatal(name, err)
	}
	n := 0
	for _, decl := range f.Decls {
		gd, ok := decl.(*ast.GenDecl)
		if !ok || gd.Tok != token.CONST {
			continue
		}
		for _, spec := range gd.Specs {
			vs := spec.(*ast.ValueSpec)
			for i, val := range vs.Values {
				lit, ok := val.(*ast.BasicLit)
				if !ok || lit.Kind != token.STRING {
					continue
				}
				n++
				code, _ := strconv.Unquote(lit.Value)
				if !core[code] {
					r.Failf("codes.go: %s = %q is not in ErrorCode (packages/core error-code.constant.ts)", vs.Names[i].Name, code)
				}
			}
		}
	}
	return n
}

func sorted(v []string) []string {
	out := slices.Clone(v)
	sort.Strings(out)
	return out
}

func sortedKeys[V any](m map[string]V) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

var _ = strings.TrimSpace
