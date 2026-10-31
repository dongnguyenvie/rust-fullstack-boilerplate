package app

import (
	"fmt"
	"regexp"
	"strings"

	"github.com/danielgtaylor/huma/v2"
)

var (
	camelCase = regexp.MustCompile(`^[a-z][a-zA-Z0-9]*$`)
	kebabPath = regexp.MustCompile(`^(/([a-z0-9]+(-[a-z0-9]+)*|\{[a-z][a-zA-Z0-9]*\}))+$`)
)

// checkOperation enforces the operation conventions of the plan when an operation is added, so a
// wrong one fails `cmd/openapi` and the boot: camelCase operationId, exactly one tag, kebab-case
// path, staff operations (`admin…`) under /v1/admin with an `admin-<module>` tag and the other way round.
func checkOperation(_ *huma.OpenAPI, op *huma.Operation) {
	var errs []string
	if !camelCase.MatchString(op.OperationID) {
		errs = append(errs, "operationId must be camelCase")
	}
	if len(op.Tags) != 1 {
		errs = append(errs, "exactly one tag")
	}
	if !kebabPath.MatchString(op.Path) {
		errs = append(errs, "path must be kebab-case")
	}
	isAdminOp := strings.HasPrefix(op.OperationID, "admin")
	isAdminPath := strings.HasPrefix(op.Path, "/v1/admin/")
	isAdminTag := len(op.Tags) == 1 && strings.HasPrefix(op.Tags[0], "admin-")
	if isAdminOp != isAdminPath || isAdminOp != isAdminTag {
		errs = append(errs, "staff operations start with admin, live under /v1/admin/ and have an admin-<module> tag")
	}
	if len(errs) > 0 {
		panic(fmt.Sprintf("operation %s %s (%s): %s", op.Method, op.Path, op.OperationID, strings.Join(errs, "; ")))
	}
}
