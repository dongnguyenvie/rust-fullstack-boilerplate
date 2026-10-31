// Command openapi prints the OpenAPI 3.1 document (YAML) of every module, without a database or
// network: `pnpm --filter api-go openapi` writes it to openapi.yaml for the client generators.
package main

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"os"

	"api/internal/app"
	"api/internal/config"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	rt := app.Offline(cfg, log)
	defer func() { _ = rt.Close(context.Background()) }()

	api := app.OpenAPI(rt.Deps)
	doc, err := api.OpenAPI().YAML()
	if err != nil {
		return err
	}
	_, err = os.Stdout.Write(doc)
	return err
}
