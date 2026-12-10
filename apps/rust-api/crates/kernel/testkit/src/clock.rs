//! [`TestClock`]: the `Clock` of `Deps` that a test can freeze and move (ENG-90, ENG-598).

use std::sync::{Mutex, MutexGuard};
use std::time::Duration;

use chrono::{DateTime, TimeDelta, Utc};
use rb_kernel_core::Clock;

/// Follows the system clock until a test says otherwise: [`freeze`](Self::freeze) stops it,
/// [`travel`](Self::travel) moves it forward (frozen or not), [`reset`](Self::reset) goes back to
/// the system clock.
///
/// It moves only what reads `Deps::clock`. Postgres `now()` and the `exp` of an access token
/// (`JwtProvider`) stay on the system clock.
#[derive(Debug, Default)]
pub struct TestClock {
    state: Mutex<State>,
}

#[derive(Debug, Default, Clone, Copy)]
struct State {
    frozen_at: Option<DateTime<Utc>>,
    offset: TimeDelta,
}

impl TestClock {
    pub fn new() -> Self {
        Self::default()
    }

    /// Stops the clock at its current instant and returns it.
    pub fn freeze(&self) -> DateTime<Utc> {
        let mut s = self.lock();
        let now = read(*s);
        *s = State {
            frozen_at: Some(now),
            offset: TimeDelta::zero(),
        };
        now
    }

    /// Stops the clock at `at`.
    pub fn freeze_at(&self, at: DateTime<Utc>) {
        *self.lock() = State {
            frozen_at: Some(at),
            offset: TimeDelta::zero(),
        };
    }

    /// Moves the clock forward by `by`.
    pub fn travel(&self, by: Duration) {
        let by = TimeDelta::from_std(by).expect("travel: duration out of range");
        self.lock().offset += by;
    }

    /// Back to the system clock.
    pub fn reset(&self) {
        *self.lock() = State::default();
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }
}

fn read(s: State) -> DateTime<Utc> {
    s.frozen_at.unwrap_or_else(Utc::now) + s.offset
}

impl Clock for TestClock {
    fn now(&self) -> DateTime<Utc> {
        read(*self.lock())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: Duration = Duration::from_secs(86_400);

    #[test]
    fn freeze_travel_reset() {
        let c = TestClock::new();
        let before = Utc::now();
        assert!(c.now() >= before, "follows the system clock");
        let at = c.freeze();
        assert_eq!(c.now(), at, "frozen");
        c.travel(DAY);
        assert_eq!(c.now(), at + TimeDelta::days(1));
        assert_eq!(
            c.freeze(),
            at + TimeDelta::days(1),
            "freeze keeps the travel"
        );
        c.freeze_at(at);
        assert_eq!(c.now(), at);
        c.reset();
        c.travel(DAY);
        assert!(
            c.now() >= before + TimeDelta::days(1),
            "moving, a day ahead"
        );
    }
}
