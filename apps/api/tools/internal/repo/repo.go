// Package repo locates the monorepo and the API folder for the check programs.
package repo

import (
	"errors"
	"os"
	"path/filepath"
)

// Root returns the monorepo root: the nearest parent holding pnpm-workspace.yaml.
func Root() (string, error) {
	dir, err := os.Getwd()
	if err != nil {
		return "", err
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "pnpm-workspace.yaml")); err == nil {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", errors.New("pnpm-workspace.yaml not found above the working directory")
		}
		dir = parent
	}
}

// API returns apps/api of the monorepo at root.
func API(root string) string { return filepath.Join(root, "apps", "api") }
