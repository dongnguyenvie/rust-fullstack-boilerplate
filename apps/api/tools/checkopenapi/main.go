// Command checkopenapi enforces the contract rules of ENG-58, ENG-62 and ENG-573 on the OpenAPI
// document cmd/openapi builds (in memory, no database or network):
//
//   - every operation has an operationId in camelCase, unique in the document;
//   - exactly one tag; a staff operation (id starts with `admin`) sits under /v1/admin with a tag
//     `admin-<module>`, and a member or public one does not;
//   - request and response bodies are named components, never inline object schemas;
//   - every operation documents a problem+json error response;
//   - path segments are kebab-case;
//   - every `{name}` of a path template is declared as a path parameter of its operation.
//
// Paths outside /v1 (the /healthz probe) are not part of the contract.
package main

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"regexp"
	"slices"
	"sort"
	"strings"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/app"
	"api/internal/config"
	"api/internal/platform"
	"api/tools/internal/report"
)

const (
	name          = "check:openapi"
	basePath      = "/v1"
	adminPath     = "/v1/admin"
	problemJSON   = "application/problem+json"
	adminTagStart = "admin-"
)

var (
	camelCase = regexp.MustCompile(`^[a-z][a-zA-Z0-9]*$`)
	kebabCase = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	adminID   = regexp.MustCompile(`^admin[A-Z]`)
	// templateParam matches a `{name}` segment of a path template.
	templateParam = regexp.MustCompile(`\{([^{}]+)\}`)
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		report.Fatal(name, err)
	}
	rt := app.Offline(cfg, slog.New(slog.NewTextHandler(io.Discard, nil)))
	defer func() { _ = rt.Close(context.Background()) }()
	doc := openAPI(rt.Deps)

	r := report.New(name)
	count := check(r, doc)
	r.Exit(fmt.Sprintf("%d operation(s) follow the contract rules", count))
}

// openAPI builds the document; huma panics when two Go types share a schema name, so the panic is
// reported as a failure that names both types instead of a stack trace.
func openAPI(d platform.Deps) (doc *huma.OpenAPI) {
	defer func() {
		if r := recover(); r != nil {
			report.Fatal(name, fmt.Errorf("building the document panicked: %v (give one of the two types a distinct schema name)", r))
		}
	}()
	return app.OpenAPI(d).OpenAPI()
}

// check judges every operation of doc and returns how many it looked at.
func check(r *report.Report, doc *huma.OpenAPI) int {
	ids := map[string]string{}
	count := 0
	paths := make([]string, 0, len(doc.Paths))
	for p := range doc.Paths {
		paths = append(paths, p)
	}
	sort.Strings(paths)
	for _, path := range paths {
		if path != basePath && !strings.HasPrefix(path, basePath+"/") {
			continue
		}
		for _, seg := range strings.Split(strings.Trim(path, "/"), "/") {
			if strings.HasPrefix(seg, "{") && strings.HasSuffix(seg, "}") {
				continue
			}
			if !kebabCase.MatchString(seg) {
				r.Failf("%s: path segment %q is not kebab-case", path, seg)
			}
		}
		item := doc.Paths[path]
		for method, op := range map[string]*huma.Operation{
			"GET": item.Get, "PUT": item.Put, "POST": item.Post, "DELETE": item.Delete,
			"OPTIONS": item.Options, "HEAD": item.Head, "PATCH": item.Patch, "TRACE": item.Trace,
		} {
			if op == nil {
				continue
			}
			count++
			checkOperation(r, ids, method+" "+path, path, op)
		}
	}
	return count
}

func checkOperation(r *report.Report, ids map[string]string, where, path string, op *huma.Operation) {
	id := op.OperationID
	switch {
	case id == "":
		r.Failf("%s: no operationId", where)
	case !camelCase.MatchString(id):
		r.Failf("%s: operationId %q is not camelCase", where, id)
	}
	if id != "" {
		if prev, dup := ids[id]; dup {
			r.Failf("%s: operationId %q is also used by %s", where, id, prev)
		}
		ids[id] = where
	}

	admin := adminID.MatchString(id)
	inAdmin := path == adminPath || strings.HasPrefix(path, adminPath+"/")
	switch {
	case admin && !inAdmin:
		r.Failf("%s: staff operation %q is outside %s", where, id, adminPath)
	case !admin && inAdmin:
		r.Failf("%s: %q sits under %s but its id does not start with admin", where, id, adminPath)
	}

	checkPathParams(r, where, path, op)

	if len(op.Tags) != 1 {
		r.Failf("%s: needs exactly one tag, has %d", where, len(op.Tags))
	} else if strings.HasPrefix(op.Tags[0], adminTagStart) != admin {
		r.Failf("%s: tag %q does not match the operation being staff=%t (staff ones use admin-<module>)", where, op.Tags[0], admin)
	}

	if op.RequestBody != nil {
		checkContent(r, where+" request", op.RequestBody.Content)
	}
	problem := false
	for status, resp := range op.Responses {
		if resp == nil {
			continue
		}
		checkContent(r, where+" response "+status, resp.Content)
		if _, ok := resp.Content[problemJSON]; ok {
			problem = true
		}
	}
	if !problem {
		r.Failf("%s: documents no %s error response", where, problemJSON)
	}
}

// checkPathParams fails when a `{name}` of the path template is not declared as a path parameter
// on the operation (OpenAPI requires it; clients generated from such a document break).
func checkPathParams(r *report.Report, where, path string, op *huma.Operation) {
	declared := map[string]bool{}
	for _, p := range op.Parameters {
		if p != nil && p.In == "path" {
			declared[p.Name] = true
		}
	}
	for _, m := range templateParam.FindAllStringSubmatch(path, -1) {
		if !declared[m[1]] {
			r.Failf("%s: path template parameter {%s} is not declared as a path parameter", where, m[1])
		}
	}
}

// checkContent fails on a body whose schema is an inline object instead of a named component.
func checkContent(r *report.Report, where string, content map[string]*huma.MediaType) {
	types := make([]string, 0, len(content))
	for t := range content {
		types = append(types, t)
	}
	slices.Sort(types)
	for _, t := range types {
		if mt := content[t]; mt != nil && inlineObject(mt.Schema) {
			r.Failf("%s (%s): body is an inline object schema, make it a named component", where, t)
		}
	}
}

// inlineObject reports whether s is, or is a list or union of, an object defined in place.
func inlineObject(s *huma.Schema) bool {
	if s == nil || s.Ref != "" {
		return false
	}
	if s.Type == "object" || len(s.Properties) > 0 {
		return true
	}
	if s.Items != nil && inlineObject(s.Items) {
		return true
	}
	for _, group := range [][]*huma.Schema{s.OneOf, s.AnyOf, s.AllOf} {
		for _, sub := range group {
			if inlineObject(sub) {
				return true
			}
		}
	}
	return false
}
