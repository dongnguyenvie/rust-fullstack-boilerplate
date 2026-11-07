//! Shared driver suite (feature `contract`): every driver runs the same cases; the redis driver
//! only when `REDIS_URL` is set (ENG-441, ENG-442). Each case gets a pub/sub built with the
//! buffer it asks for and its own topic names.
#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::future::Future;
use std::pin::Pin;
use std::time::Duration;

use crate::{PubSub, PubSubError, Subscription};

/// Builds a pub/sub with the given subscriber buffer.
pub type Make<'a> =
    &'a (dyn Fn(usize) -> Pin<Box<dyn Future<Output = Box<dyn PubSub>> + Send>> + Sync);

const WAIT: Duration = Duration::from_secs(3);
const QUIET: Duration = Duration::from_millis(300);

async fn next(sub: &mut Subscription) -> Option<Vec<u8>> {
    tokio::time::timeout(WAIT, sub.recv())
        .await
        .expect("a message arrives")
        .map(|m| m.payload)
}

async fn nothing(sub: &mut Subscription) {
    assert!(
        tokio::time::timeout(QUIET, sub.recv()).await.is_err(),
        "no message expected"
    );
}

/// Every subscriber of a topic receives a published message, in order.
pub async fn fan_out_to_every_subscriber(make: Make<'_>) {
    let ps = make(0).await;
    let mut a = ps.subscribe("fan").await.unwrap();
    let mut b = ps.subscribe("fan").await.unwrap();
    ps.publish("fan", b"one").await.unwrap();
    ps.publish("fan", b"two").await.unwrap();
    for sub in [&mut a, &mut b] {
        let m = tokio::time::timeout(WAIT, sub.recv())
            .await
            .unwrap()
            .unwrap();
        assert_eq!(m.topic, "fan");
        assert_eq!(m.payload, b"one");
        assert_eq!(next(sub).await.unwrap(), b"two");
    }
    // publishing with nobody listening is fine
    ps.publish("nobody", b"x").await.unwrap();
    // a dropped subscriber does not disturb the rest
    drop(a);
    ps.publish("fan", b"three").await.unwrap();
    assert_eq!(next(&mut b).await.unwrap(), b"three");
    ps.close().await.unwrap();
}

/// A subscriber of another topic receives nothing.
pub async fn topics_are_isolated(make: Make<'_>) {
    let ps = make(0).await;
    let mut a = ps.subscribe("iso:a").await.unwrap();
    let mut b = ps.subscribe("iso:b").await.unwrap();
    ps.publish("iso:a", b"for a").await.unwrap();
    assert_eq!(next(&mut a).await.unwrap(), b"for a");
    nothing(&mut b).await;
    ps.close().await.unwrap();
}

/// A full buffer drops messages and publish never blocks (at most once).
pub async fn slow_subscriber_misses_messages(make: Make<'_>) {
    let ps = make(2).await;
    let mut slow = ps.subscribe("slow").await.unwrap();
    const SENT: usize = 300;
    tokio::time::timeout(WAIT, async {
        for i in 0..SENT {
            ps.publish("slow", i.to_string().as_bytes()).await.unwrap();
        }
    })
    .await
    .expect("publish never blocks on a slow subscriber");
    tokio::time::sleep(QUIET).await;
    let mut got = Vec::new();
    while let Ok(Some(m)) = tokio::time::timeout(QUIET, slow.recv()).await {
        got.push(
            String::from_utf8(m.payload)
                .unwrap()
                .parse::<usize>()
                .unwrap(),
        );
    }
    assert!(!got.is_empty(), "some messages arrive");
    assert!(
        got.len() < SENT,
        "the slow subscriber missed messages: {}",
        got.len()
    );
    assert!(
        got.windows(2).all(|w| w[0] < w[1]),
        "order kept, no duplicates"
    );
    ps.close().await.unwrap();
}

/// `close` ends subscriptions; later calls fail with `Closed`.
pub async fn close_ends_subscriptions(make: Make<'_>) {
    let ps = make(0).await;
    let mut sub = ps.subscribe("closing").await.unwrap();
    ps.close().await.unwrap();
    let end = tokio::time::timeout(WAIT, sub.recv())
        .await
        .expect("recv returns");
    assert!(end.is_none(), "the subscription ended");
    assert!(matches!(
        ps.publish("closing", b"x").await,
        Err(PubSubError::Closed)
    ));
    assert!(matches!(
        ps.subscribe("closing").await,
        Err(PubSubError::Closed)
    ));

    // closing a Subscription by hand ends only that subscription
    let ps = make(0).await;
    let mut a = ps.subscribe("hand").await.unwrap();
    let mut b = ps.subscribe("hand").await.unwrap();
    a.close();
    ps.publish("hand", b"x").await.unwrap();
    assert_eq!(next(&mut b).await.unwrap(), b"x");
    // a closed receiver may still drain what was buffered, then ends
    while tokio::time::timeout(WAIT, a.recv())
        .await
        .unwrap()
        .is_some()
    {}
    ps.close().await.unwrap();
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)]
    use super::*;

    fn memory(buffer: usize) -> Pin<Box<dyn Future<Output = Box<dyn PubSub>> + Send>> {
        Box::pin(
            async move { Box::new(crate::memory::MemoryPubSub::new(buffer)) as Box<dyn PubSub> },
        )
    }

    #[cfg(feature = "redis")]
    fn redis_url() -> Option<String> {
        let url = std::env::var("REDIS_URL").ok().filter(|u| !u.is_empty());
        if url.is_none() {
            eprintln!("skipped: REDIS_URL is not set");
        }
        url
    }

    #[cfg(feature = "redis")]
    fn redis(
        url: String,
        prefix: String,
    ) -> impl Fn(usize) -> Pin<Box<dyn Future<Output = Box<dyn PubSub>> + Send>> + Sync {
        move |buffer| {
            let (url, prefix) = (url.clone(), prefix.clone());
            Box::pin(async move {
                Box::new(
                    crate::redis_driver::RedisPubSub::connect(&url, &prefix, buffer)
                        .await
                        .unwrap(),
                ) as Box<dyn PubSub>
            })
        }
    }

    macro_rules! suite {
        ($case:ident) => {
            mod $case {
                use super::*;

                #[cfg(feature = "memory")]
                #[tokio::test]
                async fn memory() {
                    super::super::$case(&super::memory).await;
                }

                #[cfg(feature = "redis")]
                #[tokio::test]
                async fn redis() {
                    let Some(url) = redis_url() else { return };
                    let prefix = format!("rbtest:{}:{}:", stringify!($case), std::process::id());
                    super::super::$case(&super::redis(url, prefix)).await;
                }
            }
        };
    }

    suite!(fan_out_to_every_subscriber);
    suite!(topics_are_isolated);
    suite!(slow_subscriber_misses_messages);
    suite!(close_ends_subscriptions);

    /// A message crosses two instances of one prefix, not of another.
    #[cfg(feature = "redis")]
    #[tokio::test]
    async fn redis_fan_out_across_processes() {
        let Some(url) = redis_url() else { return };
        let base = format!("rbtest:xproc:{}", std::process::id());
        let connect = |prefix: String| {
            let url = url.clone();
            async move {
                crate::redis_driver::RedisPubSub::connect(&url, &prefix, 0)
                    .await
                    .unwrap()
            }
        };
        let (p1, p2, other) = (
            connect(format!("{base}:a:")).await,
            connect(format!("{base}:a:")).await,
            connect(format!("{base}:b:")).await,
        );
        let mut on_p2 = p2.subscribe("t").await.unwrap();
        let mut on_other = other.subscribe("t").await.unwrap();
        p1.publish("t", b"across").await.unwrap();
        assert_eq!(next(&mut on_p2).await.unwrap(), b"across");
        nothing(&mut on_other).await;
        for p in [p1, p2, other] {
            p.close().await.unwrap();
        }
    }
}
