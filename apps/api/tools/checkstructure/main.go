// Command checkstructure enforces the layout and layer rules of apps/api-go (plan HF-2
// *Conventions*). It parses imports with go/parser and exits 1 on any violation:
//
//   - biz never imports gin, huma, gorm or a transport package;
//   - storage never imports transport; transport never imports storage;
//   - a module imports another module only through module/<other>/port;
//   - component/* never imports module/*;
//   - a module folder has module.go, model/, biz/ and transport/http/;
//   - no directory name contains '-' or '_'.
package main

import (
	"fmt"
	"go/parser"
	"go/token"
	"io/fs"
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
}

func (c *checker) fail(format string, args ...any) {
	c.failures = append(c.failures, fmt.Sprintf(format, args...))
}

func main() {
	root := "."
	if len(os.Args) > 1 {
		root = os.Args[1]
	}
	c := &checker{root: root}
	c.walk()
	c.moduleLayout()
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
		}
		return nil
	})
	if err != nil {
		c.fail("walk: %v", err)
	}
}

// layer is the module and layer of a file or import path below module/: ("auth", "biz").
func layer(rel string) (module, part string, ok bool) {
	parts := strings.Split(rel, "/")
	if len(parts) < 2 || parts[0] != "module" {
		return "", "", false
	}
	if len(parts) == 2 || strings.HasSuffix(parts[2], ".go") {
		return parts[1], "", true
	}
	return parts[1], parts[2], true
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
