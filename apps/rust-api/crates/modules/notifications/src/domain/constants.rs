//! Limits of the module (Go `model/constants.go`, notifications.md).

use std::time::Duration;

/// The queue lane of the module's jobs and listeners (ENG-476).
pub const LANE: &str = "notifications";

/// NTF-3: message pushes in one conversation inside it collapse into one.
pub const MESSAGE_COLLAPSE_WINDOW: Duration = Duration::from_secs(60);

/// NTF-10: tokens not seen for this many days are purged.
pub const TOKEN_STALE_DAYS: i64 = 90;

/// Expo receipts are ready after about 15 minutes; checked once.
pub const RECEIPTS_DELAY: Duration = Duration::from_secs(15 * 60);

/// The longest push token and device id the operations accept (Go huma tags).
pub const TOKEN_MAX: usize = 300;
pub const DEVICE_ID_MAX: usize = 200;
