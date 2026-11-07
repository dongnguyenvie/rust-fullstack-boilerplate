//! `rb_kernel_config`: the whole environment read once into typed structs, one per group, with the
//! variable names and defaults of `apps/api/.env.example` (RB-1 Design, ENG-73..78, ENG-405,
//! ENG-488, ENG-569, ENG-576). There is no global: `Config::load()` returns the value and the
//! caller passes it down.

mod error;
mod groups;
mod secret;
mod validate;
mod vars;

pub use error::{ConfigError, ConfigErrors};
pub use groups::{
    App, Auth, Db, DeployMode, Driver, Drivers, Http, Limits, Mail, Observability, Push, Realtime,
    Redis, Sms, SmsProvider, Storage, Stores,
};
pub use secret::Secret;
pub use vars::{Reader, Vars};

/// Every variable of the process, grouped.
#[derive(Debug, Clone)]
pub struct Config {
    pub app: App,
    pub http: Http,
    pub db: Db,
    pub redis: Redis,
    pub drivers: Drivers,
    pub auth: Auth,
    pub mail: Mail,
    pub sms: Sms,
    pub push: Push,
    pub storage: Storage,
    pub observability: Observability,
    pub realtime: Realtime,
    pub limits: Limits,
    pub stores: Stores,
}

impl Config {
    /// Reads `.env` (if present) under the process environment and checks what must hold at boot.
    pub fn load() -> Result<Self, ConfigErrors> {
        let vars = Vars::from_process().map_err(|e| ConfigErrors(vec![e]))?;
        Self::from_vars(&vars)
    }

    /// Builds the config from given variables (tests, tools).
    pub fn from_vars(vars: &Vars) -> Result<Self, ConfigErrors> {
        let mut r = Reader::new(vars);
        let cfg = Self {
            app: App::read(&mut r),
            http: Http::read(&mut r),
            db: Db::read(&mut r),
            redis: Redis::read(&mut r),
            drivers: Drivers::read(&mut r),
            auth: Auth::read(&mut r),
            mail: Mail::read(&mut r),
            sms: Sms::read(&mut r),
            push: Push::read(&mut r),
            storage: Storage::read(&mut r),
            observability: Observability::read(&mut r),
            realtime: Realtime::read(&mut r),
            limits: Limits::read(&mut r),
            stores: Stores::read(&mut r),
        };
        let mut errors = r.into_errors();
        if errors.is_empty() {
            errors.extend(cfg.validate());
        }
        if errors.is_empty() {
            Ok(cfg)
        } else {
            Err(ConfigErrors(errors))
        }
    }

    /// APP_ENV=production.
    pub fn is_production(&self) -> bool {
        self.app.app_env == "production"
    }

    /// DEPLOY_MODE=cluster.
    pub fn is_cluster(&self) -> bool {
        self.drivers.deploy_mode == DeployMode::Cluster
    }

    /// Boot logs the one-replica warning: DEPLOY_MODE=single in production (ENG-488).
    pub fn warn_single_replica(&self) -> bool {
        self.drivers.deploy_mode == DeployMode::Single && self.is_production()
    }

    /// Refuses workers off with the memory queue, whatever the mode: nothing would run the jobs
    /// (ENG-488). `workers` is the process's final choice (`--worker` over JOBS_WORKERS).
    pub fn check_workers(&self, workers: bool) -> Result<(), ConfigError> {
        if !workers && self.drivers.queue == Driver::Memory {
            return Err(ConfigError::Refused {
                var: "QUEUE_DRIVER",
                reason: "is memory with workers off (--worker=false or JOBS_WORKERS=off): nothing would run the jobs; use QUEUE_DRIVER=redis and the worker binary, or run the workers here".into(),
            });
        }
        Ok(())
    }

    /// Whether any component driver is redis.
    pub fn uses_redis(&self) -> bool {
        [self.drivers.cache, self.drivers.pubsub, self.drivers.queue].contains(&Driver::Redis)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: defaults equal apps/api/.env.example values"]
    fn defaults_match_env_example() {}

    #[test]
    #[ignore = "test ticket: cluster needs redis drivers and REDIS_URL"]
    fn cluster_refuses_memory_drivers() {}

    #[test]
    #[ignore = "test ticket: workers off with memory queue is refused"]
    fn workers_off_memory_queue_refused() {}

    #[test]
    #[ignore = "test ticket: production requires secrets, refuses stub/email SMS and empty SMTP_HOST"]
    fn production_refusals() {}

    #[test]
    #[ignore = "test ticket: Secret Debug never prints the value"]
    fn secret_debug_redacted() {}

    #[test]
    #[ignore = "test ticket: process env wins over .env file values"]
    fn process_env_over_dotenv() {}
}
