// Package app builds the process: components (deps.go), the HTTP API (http.go), the module list
// (modules.go), and runs it until a signal with a graceful shutdown (SHUTDOWN_TIMEOUT_MS).
package app

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"api/internal/config"
)

// Options of a run.
type Options struct {
	// HTTP serves the API.
	HTTP bool
	// Worker runs the queue handlers and schedules in this process.
	Worker bool
}

// Run builds everything and serves until ctx is done (SIGINT / SIGTERM), then shuts down within
// SHUTDOWN_TIMEOUT_MS.
func Run(ctx context.Context, cfg *config.Config, log *slog.Logger, opts Options) error {
	rt, err := Build(ctx, cfg, log)
	if err != nil {
		return err
	}
	mods := modules(rt.Deps)
	for _, m := range mods {
		m.Jobs(rt.Queue)
	}

	if opts.Worker {
		if err := rt.Queue.Start(ctx); err != nil {
			return errors.Join(err, rt.Close(context.Background()))
		}
		log.Info("queue workers started", "driver", cfg.QueueDriver)
	} else if cfg.QueueDriver == config.DriverMemory {
		log.Warn("workers off with the memory queue: jobs enqueued here never run")
	}

	var srv *http.Server
	serveErr := make(chan error, 1)
	if opts.HTTP {
		engine, _ := NewHTTP(rt.Deps, rt.Hub, mods)
		srv = &http.Server{
			Addr:              ":" + strconv.Itoa(cfg.Port),
			Handler:           engine,
			ReadHeaderTimeout: 10 * time.Second,
		}
		go func() {
			log.Info("http listening", "port", cfg.Port)
			if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
				serveErr <- err
			}
			close(serveErr)
		}()
	}

	var runErr error
	select {
	case <-ctx.Done():
		log.Info("shutting down")
	case err, ok := <-serveErr:
		if ok {
			runErr = fmt.Errorf("http: %w", err)
		}
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout())
	defer cancel()
	if srv != nil {
		runErr = errors.Join(runErr, srv.Shutdown(shutdownCtx))
	}
	return errors.Join(runErr, rt.Close(shutdownCtx))
}
