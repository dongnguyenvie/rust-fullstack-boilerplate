// Command checkstructure enforces the layout and layer rules of apps/api-go (plan HF-2
// *Conventions*). It parses imports with go/parser and exits 1 on any violation:
//
//   - biz never imports gin, huma, gorm or a transport package (the layer rules apply inside a
//     module sub-folder too: module/<m>/<sub>/biz);
//   - storage never imports transport; transport never imports storage;
//   - a module imports another module only through module/<other>/port;
//   - component/* never imports module/*;
//   - a module folder has module.go, model/, biz/ and transport/http/;
//   - no directory name contains '-' or '_';
//   - in module/*/storage no query or transaction starts from a struct's *gorm.DB field
//     (.WithContext( or .Transaction( on it): dbtx.Conn / dbtx.Run carry the transaction
//     (ENG-480, ENG-489);
//   - a module maps or reads only its own tables (tables.go, ENG-480, ENG-567), with no allowlist.
package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
)

const modulePath = "api"

var (
	forbiddenInBiz = []string{"github.com/gin-gonic/gin", "github.com/danielgtaylor/huma", "gorm.io/"}
	skipDirs       = []string{".git", "bin", "node_modules", "testdata"}
)

type checker struct {
	root     string
	failures []string
	// storage maps a module/<m>/storage directory (relative) to its Go files (relative).
	storage map[string][]string
}

func (c *checker) fail(format string, args ...any) {
	c.failures = append(c.failures, fmt.Sprintf(format, args...))
}

func main() {
	root := "."
	if len(os.Args) > 1 {
		root = os.Args[1]
	}
	c := &checker{root: root, storage: map[string][]string{}}
	c.walk()
	c.moduleLayout()
	c.txCarrier()
	c.tables()
	if len(c.failures) > 0 {
		for _, f := range c.failures {
			fmt.Fprintln(os.Stderr, "check:structure:", f)
		}
		fmt.Fprintf(os.Stderr, "check:structure: %d problem(s)\n", len(c.failures))
		os.Exit(1)
	}
	fmt.Println("check:structure: ok")
}

func (c *checker) walk() {
	err := filepath.WalkDir(c.root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(c.root, path)
		rel = filepath.ToSlash(rel)
		if d.IsDir() {
			if slices.Contains(skipDirs, d.Name()) {
				return filepath.SkipDir
			}
			if rel != "." && strings.ContainsAny(d.Name(), "-_") {
				c.fail("%s: directory names have no '-' or '_'", rel)
			}
			return nil
		}
		if strings.HasSuffix(rel, ".go") {
			c.file(path, rel)
			if _, part, ok := layer(rel); ok && part == "storage" {
				dir := filepath.ToSlash(filepath.Dir(rel))
				c.storage[dir] = append(c.storage[dir], rel)
			}
		}
		return nil
	})
	if err != nil {
		c.fail("walk: %v", err)
	}
}

// layers are the folders whose import rules the check applies, also inside a module sub-folder
// (module/moderation/screening/biz is biz of moderation, ENG-350).
var layers = []string{"biz", "model", "port", "storage", "transport"}

// layer is the module and layer of a file or import path below module/: ("auth", "biz"); the
// layer is the first layer folder below the module folder, "" for a file outside every layer
// (module.go, a vendor driver package).
func layer(rel string) (module, part string, ok bool) {
	parts := strings.Split(rel, "/")
	if len(parts) < 2 || parts[0] != "module" {
		return "", "", false
	}
	for _, seg := range parts[2:] {
		if strings.HasSuffix(seg, ".go") {
			break
		}
		if slices.Contains(layers, seg) {
			return parts[1], seg, true
		}
	}
	return parts[1], "", true
}

func (c *checker) file(path, rel string) {
	f, err := parser.ParseFile(token.NewFileSet(), path, nil, parser.ImportsOnly)
	if err != nil {
		c.fail("%s: %v", rel, err)
		return
	}
	fromModule, fromLayer, inModule := layer(rel)
	inComponent := strings.HasPrefix(rel, "component/")
	for _, spec := range f.Imports {
		imp, _ := strconv.Unquote(spec.Path.Value)
		local, isLocal := strings.CutPrefix(imp, modulePath+"/")
		if inComponent && isLocal && strings.HasPrefix(local, "module/") {
			c.fail("%s: component imports %s (components never import modules)", rel, imp)
		}
		if !inModule {
			continue
		}
		if fromLayer == "biz" {
			for _, bad := range forbiddenInBiz {
				if strings.HasPrefix(imp, bad) {
					c.fail("%s: biz imports %s", rel, imp)
				}
			}
		}
		if !isLocal {
			continue
		}
		toModule, toLayer, toIsModule := layer(local)
		if !toIsModule {
			continue
		}
		if toModule != fromModule {
			if toLayer != "port" {
				c.fail("%s: imports %s (another module only through module/%s/port)", rel, imp, toModule)
			}
			continue
		}
		switch {
		case fromLayer == "biz" && toLayer == "transport":
			c.fail("%s: biz imports transport (%s)", rel, imp)
		case fromLayer == "storage" && toLayer == "transport":
			c.fail("%s: storage imports transport (%s)", rel, imp)
		case fromLayer == "transport" && toLayer == "storage":
			c.fail("%s: transport imports storage (%s)", rel, imp)
		}
	}
}

func (c *checker) moduleLayout() {
	entries, err := os.ReadDir(filepath.Join(c.root, "module"))
	if err != nil {
		if !os.IsNotExist(err) {
			c.fail("module: %v", err)
		}
		return
	}
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		for _, want := range []string{"module.go", "model", "biz", "transport/http"} {
			if _, err := os.Stat(filepath.Join(c.root, "module", e.Name(), want)); err != nil {
				c.fail("module/%s: missing %s", e.Name(), want)
			}
		}
	}
}

// carrierCalls are the gorm.DB methods that bypass the transaction ctx carries when called on the
// pool a store holds.
var carrierCalls = []string{"WithContext", "Transaction"}

// txCarrier fails on s.<field>.WithContext( / s.<field>.Transaction( in module/*/storage when
// <field> is a struct field of type *gorm.DB: such a query or transaction ignores the transaction
// ctx carries and asks the pool for a second connection (ENG-489).
func (c *checker) txCarrier() {
	for _, dir := range slices.Sorted(maps.Keys(c.storage)) {
		fset := token.NewFileSet()
		files := map[string]*ast.File{}
		fields := map[string]bool{}
		for _, rel := range c.storage[dir] {
			f, err := parser.ParseFile(fset, filepath.Join(c.root, filepath.FromSlash(rel)), nil, parser.SkipObjectResolution)
			if err != nil {
				c.fail("%s: %v", rel, err)
				continue
			}
			files[rel] = f
			for name := range gormFields(f) {
				fields[name] = true
			}
		}
		if len(fields) == 0 {
			continue
		}
		for _, rel := range slices.Sorted(maps.Keys(files)) {
			ast.Inspect(files[rel], func(n ast.Node) bool {
				call, ok := n.(*ast.CallExpr)
				if !ok {
					return true
				}
				method, ok := call.Fun.(*ast.SelectorExpr)
				if !ok || !slices.Contains(carrierCalls, method.Sel.Name) {
					return true
				}
				field, ok := method.X.(*ast.SelectorExpr)
				if !ok || !fields[field.Sel.Name] {
					return true
				}
				recv, ok := field.X.(*ast.Ident)
				if !ok {
					return true
				}
				pos := fset.Position(call.Pos())
				c.fail("%s:%d: %s.%s.%s( on a *gorm.DB field ignores the transaction ctx carries: start the query from dbtx.Conn(ctx, %s.%s) and a transaction with dbtx.Run (ENG-489)",
					rel, pos.Line, recv.Name, field.Sel.Name, method.Sel.Name, recv.Name, field.Sel.Name)
				return true
			})
		}
	}
}

// gormFields are the names of the struct fields of type *gorm.DB declared in f.
func gormFields(f *ast.File) map[string]bool {
	gormName := ""
	for _, spec := range f.Imports {
		if imp, _ := strconv.Unquote(spec.Path.Value); imp == "gorm.io/gorm" {
			gormName = "gorm"
			if spec.Name != nil {
				gormName = spec.Name.Name
			}
		}
	}
	out := map[string]bool{}
	if gormName == "" {
		return out
	}
	ast.Inspect(f, func(n ast.Node) bool {
		st, ok := n.(*ast.StructType)
		if !ok {
			return true
		}
		for _, field := range st.Fields.List {
			star, ok := field.Type.(*ast.StarExpr)
			if !ok {
				continue
			}
			sel, ok := star.X.(*ast.SelectorExpr)
			if !ok || sel.Sel.Name != "DB" {
				continue
			}
			if pkg, ok := sel.X.(*ast.Ident); !ok || pkg.Name != gormName {
				continue
			}
			for _, name := range field.Names {
				out[name.Name] = true
			}
		}
		return true
	})
	return out
}
