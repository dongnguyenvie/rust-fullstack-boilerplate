//! Shared driver suite (feature `contract`): every driver runs the same cases in RB-1.20; the
//! redis driver only when `REDIS_URL` is set. Skipped stubs until then (ENG-441).

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: every subscriber of a topic receives a published message"]
    fn fan_out_to_every_subscriber() {}
    #[test]
    #[ignore = "test ticket: a subscriber of another topic receives nothing"]
    fn topics_are_isolated() {}
    #[test]
    #[ignore = "test ticket: a full buffer drops messages, publish never blocks (at most once)"]
    fn slow_subscriber_misses_messages() {}
    #[test]
    #[ignore = "test ticket: close ends subscriptions, later calls fail with Closed"]
    fn close_ends_subscriptions() {}
    #[test]
    #[ignore = "test ticket: redis only: a message crosses two instances of one prefix, not of another"]
    fn redis_fan_out_across_processes() {}
}
