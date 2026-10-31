// Command openapi prints the OpenAPI 3.1 document (YAML) of every module, without a database or
// network: `pnpm --filter api-go openapi` writes it to openapi.yaml for the client generators.
package main

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"os"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/app"
	"api/internal/config"
	"api/internal/platform"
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

	api, err := buildAPI(rt.Deps)
	if err != nil {
		return err
	}
	doc, err := api.OpenAPI().YAML()
	if err != nil {
		return err
	}
	_, err = os.Stdout.Write(doc)
	return err
}

// buildAPI turns huma's schema registry panic (two Go types with one schema name, e.g.
// `duplicate name: Place, new type: biz.Place, existing type: biz.Place`) into an error that says
// to give one of the types a distinct name.
func buildAPI(d platform.Deps) (api huma.API, err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("openapi: building the document panicked: %v "+
				"(two types share a schema name: rename one of them, e.g. ConversationPage)", r)
		}
	}()
	return app.OpenAPI(d), nil
}
