// Package report collects the findings of a check program and turns them into its exit status.
package report

import (
	"fmt"
	"os"
)

// Report is the list of problems one check found.
type Report struct {
	name     string
	problems []string
}

// New returns an empty report for the check called name (`check:openapi`).
func New(name string) *Report { return &Report{name: name} }

// Failf records a problem.
func (r *Report) Failf(format string, args ...any) {
	r.problems = append(r.problems, fmt.Sprintf(format, args...))
}

// Warnf prints a warning that does not fail the check.
func (r *Report) Warnf(format string, args ...any) {
	fmt.Fprintf(os.Stderr, "%s: warning: %s\n", r.name, fmt.Sprintf(format, args...))
}

// Exit prints the problems and exits 1, or prints summary and returns when there are none.
func (r *Report) Exit(summary string) {
	if len(r.problems) > 0 {
		for _, p := range r.problems {
			fmt.Fprintf(os.Stderr, "%s: %s\n", r.name, p)
		}
		fmt.Fprintf(os.Stderr, "%s: %d problem(s)\n", r.name, len(r.problems))
		os.Exit(1)
	}
	fmt.Printf("%s: %s\n", r.name, summary)
}

// Fatal reports an error that stops the check before it can judge anything.
func Fatal(name string, err error) {
	fmt.Fprintf(os.Stderr, "%s: %v\n", name, err)
	os.Exit(1)
}
