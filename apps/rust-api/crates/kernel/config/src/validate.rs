//! Boot refusals (ENG-74, ENG-75, ENG-488, ENG-575, ENG-576); the same checks as the Go loader.

use crate::{Config, ConfigError, DeployMode, Driver, SmsProvider};

impl Config {
    pub(crate) fn validate(&self) -> Vec<ConfigError> {
        let mut errs = Vec::new();
        if self.is_production() {
            let required: [(&'static str, bool); 6] = [
                ("AUTH_OTP_SECRET", self.auth.otp_secret.is_none()),
                ("APP_ENCRYPTION_KEY", self.auth.encryption_key.is_none()),
                (
                    "MARKETING_UNSUBSCRIBE_SECRET",
                    self.mail.marketing_unsubscribe_secret.is_none(),
                ),
                ("JWT_PRIVATE_KEY", self.auth.jwt_private_key.is_none()),
                ("JWT_PUBLIC_KEY", self.auth.jwt_public_key.is_none()),
                ("BAN_LIST_SECRET", self.auth.ban_list_secret.is_none()),
            ];
            for (var, missing) in required {
                if missing {
                    errs.push(ConfigError::Required {
                        var,
                        when: "in production",
                    });
                }
            }
            if matches!(self.sms.provider, SmsProvider::Stub | SmsProvider::Email) {
                errs.push(ConfigError::Refused {
                    var: "SMS_PROVIDER",
                    reason: "stub and email are refused in production".into(),
                });
            }
            if self.mail.smtp_host.is_empty() {
                errs.push(ConfigError::Required {
                    var: "SMTP_HOST",
                    when: "in production (an empty one logs mails, one-time codes included)",
                });
            }
        }
        self.validate_runtime(&mut errs);
        if self.drivers.deploy_mode == DeployMode::Cluster {
            for (var, d) in [
                ("CACHE_DRIVER", self.drivers.cache),
                ("PUBSUB_DRIVER", self.drivers.pubsub),
                ("QUEUE_DRIVER", self.drivers.queue),
            ] {
                if d != Driver::Redis {
                    errs.push(ConfigError::Refused {
                        var,
                        reason: "must be redis with DEPLOY_MODE=cluster".into(),
                    });
                }
            }
        }
        if self.uses_redis() && self.redis.url.is_none() {
            errs.push(ConfigError::Required {
                var: "REDIS_URL",
                when: "when a driver is redis",
            });
        }
        errs
    }

    /// ENG-575: every limit positive, statement timeout below the request deadline, the drain
    /// inside the shutdown budget, idle connections within the pool.
    fn validate_runtime(&self, errs: &mut Vec<ConfigError>) {
        let positive = |errs: &mut Vec<ConfigError>, var: &'static str, ok: bool| {
            if !ok {
                errs.push(ConfigError::Refused {
                    var,
                    reason: "must be positive".into(),
                });
            }
        };
        positive(
            errs,
            "SHUTDOWN_TIMEOUT_MS",
            !self.limits.shutdown_timeout.is_zero(),
        );
        positive(
            errs,
            "REQUEST_TIMEOUT_MS",
            !self.limits.request_timeout.is_zero(),
        );
        positive(
            errs,
            "DB_STATEMENT_TIMEOUT_MS",
            !self.db.statement_timeout.is_zero(),
        );
        positive(errs, "DB_MAX_OPEN_CONNS", self.db.max_open_conns > 0);
        positive(
            errs,
            "DB_CONN_MAX_LIFETIME_S",
            !self.db.conn_max_lifetime.is_zero(),
        );
        positive(
            errs,
            "REALTIME_MAX_SOCKETS_PER_MEMBER",
            self.realtime.max_sockets_per_member > 0,
        );
        if self.limits.shutdown_drain >= self.limits.shutdown_timeout {
            errs.push(ConfigError::Refused {
                var: "SHUTDOWN_DRAIN_MS",
                reason: "must be below SHUTDOWN_TIMEOUT_MS".into(),
            });
        }
        if self.db.statement_timeout >= self.limits.request_timeout {
            errs.push(ConfigError::Refused {
                var: "DB_STATEMENT_TIMEOUT_MS",
                reason: "must be below REQUEST_TIMEOUT_MS".into(),
            });
        }
        if self.db.max_idle_conns > self.db.max_open_conns {
            errs.push(ConfigError::Refused {
                var: "DB_MAX_IDLE_CONNS",
                reason: "must be between 0 and DB_MAX_OPEN_CONNS".into(),
            });
        }
    }
}
