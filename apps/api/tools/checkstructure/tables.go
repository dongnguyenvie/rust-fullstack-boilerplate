package main

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"maps"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// sqlTable is a table named by raw SQL: an upper-case FROM, JOIN, INTO or UPDATE and the name
// after it. Prose in log messages is lower case, so it does not match.
var sqlTable = regexp.MustCompile(`\b(?:FROM|JOIN|INTO|UPDATE)\s+(?:ONLY\s+)?"?([a-z_][a-z0-9_]*)"?`)

// tableRef is one table a storage file names.
type tableRef struct {
	table string
	file  string
	line  int
}

// tables is the table-ownership check (ENG-121, ENG-480, ENG-567): every TableName() of
// module/<m>/model belongs to <m> and no two modules map one table; a storage file of <m> that
// names another module's table (raw SQL, Table("t"), Model(&x) of another module's entity) fails.
// There is no allowlist: another module's data is read through its port.
func (c *checker) tables() {
	owners, entities := c.tableOwners()

	for _, t := range slices.Sorted(maps.Keys(owners)) {
		if ms := owners[t]; len(ms) > 1 {
			c.fail("table %s is mapped by module/%s: one module owns a table (ENG-121, ENG-480); the others read it through its port",
				t, strings.Join(ms, ", module/"))
		}
	}

	storage := c.moduleStorage()
	for _, m := range slices.Sorted(maps.Keys(storage)) {
		for _, ref := range c.storageTables(m, storage[m], entities) {
			ms := owners[ref.table]
			if len(ms) == 0 || slices.Contains(ms, m) {
				continue
			}
			c.fail("%s:%d: module/%s reads table %s of module/%s: ask through an interface its biz declares, answered by that module's port (ENG-473, ENG-567)",
				ref.file, ref.line, m, ref.table, strings.Join(ms, ", module/"))
		}
	}
}

// tableOwners maps each table to the modules whose model maps it (sorted), and each module's
// entity type names to their table.
func (c *checker) tableOwners() (map[string][]string, map[string]map[string]string) {
	owners := map[string][]string{}
	entities := map[string]map[string]string{}
	c.moduleFiles(func(m, rel string, segments []string) {
		if !slices.Contains(segments, "model") {
			return
		}
		f, err := parser.ParseFile(token.NewFileSet(), filepath.Join(c.root, filepath.FromSlash(rel)), nil, parser.SkipObjectResolution)
		if err != nil {
			c.fail("%s: %v", rel, err)
			return
		}
		for _, decl := range f.Decls {
			typ, table, ok := tableNameDecl(decl)
			if !ok {
				continue
			}
			if entities[m] == nil {
				entities[m] = map[string]string{}
			}
			entities[m][typ] = table
			if !slices.Contains(owners[table], m) {
				owners[table] = append(owners[table], m)
				slices.Sort(owners[table])
			}
		}
	})
	return owners, entities
}

// tableNameDecl reads `func (T) TableName() string { return "t" }`.
func tableNameDecl(decl ast.Decl) (typ, table string, ok bool) {
	fn, isFn := decl.(*ast.FuncDecl)
	if !isFn || fn.Name.Name != "TableName" || fn.Recv == nil || len(fn.Recv.List) != 1 || fn.Body == nil || len(fn.Body.List) != 1 {
		return "", "", false
	}
	recv := fn.Recv.List[0].Type
	if star, isStar := recv.(*ast.StarExpr); isStar {
		recv = star.X
	}
	id, isIdent := recv.(*ast.Ident)
	ret, isRet := fn.Body.List[0].(*ast.ReturnStmt)
	if !isIdent || !isRet || len(ret.Results) != 1 {
		return "", "", false
	}
	lit, isLit := ret.Results[0].(*ast.BasicLit)
	if !isLit || lit.Kind != token.STRING {
		return "", "", false
	}
	table, err := strconv.Unquote(lit.Value)
	return id.Name, table, err == nil
}

// moduleStorage maps each module to its storage files (module/<m>/**/storage/**, tests excluded).
func (c *checker) moduleStorage() map[string][]string {
	out := map[string][]string{}
	c.moduleFiles(func(m, rel string, segments []string) {
		if slices.Contains(segments, "storage") {
			out[m] = append(out[m], rel)
		}
	})
	return out
}

// moduleFiles calls fn for every non-test Go file below module/<m>/ with the directory segments
// between the module folder and the file.
func (c *checker) moduleFiles(fn func(m, rel string, segments []string)) {
	base := filepath.Join(c.root, "module")
	err := filepath.WalkDir(base, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if slices.Contains(skipDirs, d.Name()) {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}
		rel, _ := filepath.Rel(c.root, path)
		rel = filepath.ToSlash(rel)
		parts := strings.Split(rel, "/")
		if len(parts) < 3 {
			return nil
		}
		fn(parts[1], rel, parts[2:len(parts)-1])
		return nil
	})
	if err != nil && !os.IsNotExist(err) {
		c.fail("module: %v", err)
	}
}

// storageTables are the tables module m's storage files name: raw SQL, Table("t"), and
// Model(&x) / Model(x) of an entity of another module's package.
func (c *checker) storageTables(m string, files []string, entities map[string]map[string]string) []tableRef {
	var out []tableRef
	for _, rel := range files {
		fset := token.NewFileSet()
		f, err := parser.ParseFile(fset, filepath.Join(c.root, filepath.FromSlash(rel)), nil, parser.SkipObjectResolution)
		if err != nil {
			c.fail("%s: %v", rel, err)
			continue
		}
		imports := moduleImports(f)
		seen := map[string]bool{}
		add := func(table string, pos token.Pos) {
			if table == "" || seen[table] {
				return
			}
			seen[table] = true
			out = append(out, tableRef{table: table, file: rel, line: fset.Position(pos).Line})
		}
		ast.Inspect(f, func(n ast.Node) bool {
			switch n := n.(type) {
			case *ast.BasicLit:
				if n.Kind == token.STRING {
					for _, match := range sqlTable.FindAllStringSubmatch(n.Value, -1) {
						add(match[1], n.Pos())
					}
				}
			case *ast.CallExpr:
				sel, ok := n.Fun.(*ast.SelectorExpr)
				if !ok || len(n.Args) == 0 {
					return true
				}
				switch sel.Sel.Name {
				case "Table":
					if lit, ok := n.Args[0].(*ast.BasicLit); ok && lit.Kind == token.STRING {
						if s, err := strconv.Unquote(lit.Value); err == nil {
							add(strings.Fields(s + " ")[0], n.Pos())
						}
					}
				case "Model":
					if other, typ, ok := entityArg(n.Args[0], imports); ok && other != m {
						add(entities[other][typ], n.Pos())
					}
				}
			}
			return true
		})
	}
	return out
}

// moduleImports maps the local name of each import of api/module/<other>/... to <other>.
func moduleImports(f *ast.File) map[string]string {
	out := map[string]string{}
	for _, spec := range f.Imports {
		path, _ := strconv.Unquote(spec.Path.Value)
		local, ok := strings.CutPrefix(path, modulePath+"/module/")
		if !ok {
			continue
		}
		name := path[strings.LastIndex(path, "/")+1:]
		if spec.Name != nil {
			name = spec.Name.Name
		}
		out[name] = strings.Split(local, "/")[0]
	}
	return out
}

// entityArg reads &pkg.T{}, &pkg.T or pkg.T{} where pkg imports another module.
func entityArg(arg ast.Expr, imports map[string]string) (module, typ string, ok bool) {
	if u, isUnary := arg.(*ast.UnaryExpr); isUnary && u.Op == token.AND {
		arg = u.X
	}
	if lit, isLit := arg.(*ast.CompositeLit); isLit {
		arg = lit.Type
	}
	sel, isSel := arg.(*ast.SelectorExpr)
	if !isSel {
		return "", "", false
	}
	pkg, isIdent := sel.X.(*ast.Ident)
	if !isIdent {
		return "", "", false
	}
	module, ok = imports[pkg.Name]
	return module, sel.Sel.Name, ok
}
