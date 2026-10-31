package config

import (
	"errors"
	"fmt"
)

// Deploy modes (DEPLOY_MODE, ENG-488).
const (
	// DeploySingle is one cmd/api process serving HTTP and running the workers and schedules;
	// memory drivers are allowed.
	DeploySingle = "single"
	// DeployCluster is any number of cmd/api --worker=false and cmd/worker processes on Redis.
	DeployCluster = "cluster"
)

// Deploy is the topology of the deployment (ENG-488); embedded in Config, so cfg.DeployMode.
type Deploy struct {
	DeployMode string `env:"DEPLOY_MODE" envDefault:"single"`
}

// ErrWorkersOffMemoryQueue refuses a process that enqueues on the memory queue without running
// its workers: nothing would ever run its jobs (ENG-488).
var ErrWorkersOffMemoryQueue = errors.New("config: workers off (--worker=false or JOBS_WORKERS=off) with QUEUE_DRIVER=memory: nothing would run the jobs; use QUEUE_DRIVER=redis and cmd/worker, or run the workers here")

// IsCluster reports DEPLOY_MODE=cluster.
func (c *Config) IsCluster() bool { return c.DeployMode == DeployCluster }

// WarnSingleReplica reports that boot logs the one-replica warning: DEPLOY_MODE=single in
// production, where memory drivers are per process (ENG-488).
func (c *Config) WarnSingleReplica() bool {
	return c.DeployMode == DeploySingle && c.IsProduction()
}

// CheckWorkers refuses workers off with the memory queue, whatever the mode (ENG-488).
func (c *Config) CheckWorkers(workers bool) error {
	if !workers && c.QueueDriver == DriverMemory {
		return ErrWorkersOffMemoryQueue
	}
	return nil
}

// validateDeploy checks DEPLOY_MODE against the drivers (ENG-74, ENG-488); REDIS_URL is then
// required by validateRedis.
func (c *Config) validateDeploy() []error {
	switch c.DeployMode {
	case DeploySingle:
		return nil
	case DeployCluster:
		var errs []error
		for _, d := range []struct{ name, value string }{
			{"CACHE_DRIVER", c.CacheDriver},
			{"PUBSUB_DRIVER", c.PubSubDriver},
			{"QUEUE_DRIVER", c.QueueDriver},
		} {
			if d.value != DriverRedis {
				errs = append(errs, fmt.Errorf("config: DEPLOY_MODE=cluster needs %s=redis (got %q)", d.name, d.value))
			}
		}
		return errs
	default:
		return []error{fmt.Errorf("config: DEPLOY_MODE=%q is not one of single, cluster", c.DeployMode)}
	}
}
