// Command worker runs only the queue workers and schedules, with no HTTP server: the worker
// role of DEPLOY_MODE=cluster on QUEUE_DRIVER=redis (ENG-488), with the shutdown and observability
// of cmd/api. With the memory driver it only sees the jobs it enqueues itself.
package main

import (
	"context"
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
	log := observability.NewLogger(cfg.Obs.LogLevel)
	if cfg.QueueDriver == config.DriverMemory {
		log.Warn("worker with the memory queue: it runs schedules only, the API's jobs stay in the API process; use QUEUE_DRIVER=redis")
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	return app.Run(ctx, cfg, log, app.Options{HTTP: false, Worker: true})
}
