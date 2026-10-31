// Package app builds the process: components (deps.go), the HTTP API (http.go), the module list
// (modules.go), and runs it until a signal with a graceful shutdown in the steps of ENG-575.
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
// SHUTDOWN_TIMEOUT_MS (shutdown).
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
	var ready *readiness
	serveErr := make(chan error, 1)
	if opts.HTTP {
		engine, _ := NewHTTP(rt.Deps, mods)
		ready = newReadiness(rt.Deps)
		ready.register(engine)
		srv = newServer(cfg, engine)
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
	return errors.Join(runErr, shutdown(cfg, log, rt, srv, ready, runErr == nil))
}

// Server timeouts of ENG-575 (the write timeout is REQUEST_TIMEOUT_MS plus writeTimeoutMargin).
const (
	readHeaderTimeout  = 5 * time.Second
	readTimeout        = 30 * time.Second
	idleTimeout        = 120 * time.Second
	writeTimeoutMargin = 5 * time.Second
)

// newServer bounds every phase of a connection (ENG-575). The realtime handler clears its
// connection's deadlines before the upgrade, so a socket outlives them.
func newServer(cfg *config.Config, h http.Handler) *http.Server {
	return &http.Server{
		Addr:              ":" + strconv.Itoa(cfg.Port),
		Handler:           h,
		ReadHeaderTimeout: readHeaderTimeout,
		ReadTimeout:       readTimeout,
		WriteTimeout:      cfg.RequestTimeout() + writeTimeoutMargin,
		IdleTimeout:       idleTimeout,
	}
}

// Shares of the shutdown budget (ENG-575): HTTP and the realtime hub get httpShare of what is left
// after the drain, the queue queueShare of what is left after them, the rest of the components
// the remainder. A step that ends early leaves its time to the next.
const (
	httpShare  = 0.4
	queueShare = 0.7
)

// shutdown runs the steps of ENG-575 within SHUTDOWN_TIMEOUT_MS: /readyz turns 503 and, when the
// server was serving, the process keeps serving for SHUTDOWN_DRAIN_MS; then HTTP Shutdown and the
// hub (1001) together; then the queue drains; then everything else closes (Runtime.Close: pubsub,
// cache, database, observability; the hub and the queue are closed already).
func shutdown(cfg *config.Config, log *slog.Logger, rt *Runtime, srv *http.Server, ready *readiness, drain bool) error {
	start := time.Now()
	deadline := start.Add(cfg.ShutdownTimeout())
	step := func(share float64) (context.Context, context.CancelFunc) {
		left := time.Until(deadline)
		return context.WithTimeout(context.Background(), time.Duration(float64(left)*share))
	}

	if ready != nil {
		ready.stop()
	}
	if srv != nil && drain && cfg.ShutdownDrain() > 0 {
		log.Info("shutdown: draining, /readyz answers 503", "drainMs", cfg.ShutdownDrainMS)
		time.Sleep(cfg.ShutdownDrain())
	}

	var errs []error
	httpCtx, cancelHTTP := step(httpShare)
	hubErr := make(chan error, 1)
	go func() { hubErr <- rt.Hub.Close(httpCtx) }()
	if srv != nil {
		if err := srv.Shutdown(httpCtx); err != nil {
			errs = append(errs, fmt.Errorf("http shutdown: %w", err))
		}
	}
	if err := <-hubErr; err != nil {
		errs = append(errs, fmt.Errorf("realtime hub: %w", err))
	}
	cancelHTTP()

	queueCtx, cancelQueue := step(queueShare)
	if err := rt.Queue.Close(queueCtx); err != nil {
		errs = append(errs, fmt.Errorf("queue: %w", err))
	}
	cancelQueue()

	restCtx, cancelRest := context.WithDeadline(context.Background(), deadline)
	defer cancelRest()
	errs = append(errs, rt.Close(restCtx))
	log.Info("shutdown done", "tookMs", time.Since(start).Milliseconds())
	return errors.Join(errs...)
}
