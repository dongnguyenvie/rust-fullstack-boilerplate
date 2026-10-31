// Command api serves the HTTP API and, unless --worker=false (or JOBS_WORKERS=off), runs the
// queue workers in the same process (the memory queue needs that).
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"syscall"

	"api/component/observability"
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
	worker := flag.Bool("worker", cfg.WorkersEnabled(), "run queue workers and schedules in this process")
	flag.Parse()

	log := observability.NewLogger(cfg.Obs.LogLevel)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	return app.Run(ctx, cfg, log, app.Options{HTTP: true, Worker: *worker})
}
