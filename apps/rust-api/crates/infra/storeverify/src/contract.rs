//! Shared driver suite (feature `contract`): every driver of `rb_infra_storeverify` runs the same
//! cases. A driver test builds the driver with what the store knows (the `fake` driver by
//! default; `appstore` and `googleplay` with recorded payloads in tests B) and calls each case;
//! a case returns `Err` with what differs. Skipped stubs below until the test ticket (ENG-441).

use rb_kernel_core::enums::StoreEnvironment;

use crate::{AppStore, GooglePlay, StoreError};

type Outcome = std::result::Result<(), String>;

fn expect<T: std::fmt::Debug>(case: &str, got: crate::Result<T>, want: StoreError) -> Outcome {
    match got {
        Err(e) if e == want => Ok(()),
        other => Err(format!("{case}: want {want:?}, got {other:?}")),
    }
}

/// A payload that is not a signed JWS of the store is Invalid (or Unavailable without
/// configuration, never accepted).
pub async fn app_store_rejects_garbage(store: &dyn AppStore) -> Outcome {
    for case in ["", "not-a-jws", "a.b.c"] {
        match store.verify_transaction(case).await {
            Err(_) => {}
            Ok(t) => return Err(format!("verify_transaction({case:?}) accepted {t:?}")),
        }
        if let Ok(n) = store.verify_notification(case).await {
            return Err(format!("verify_notification({case:?}) accepted {n:?}"));
        }
    }
    Ok(())
}

/// An original transaction id the store does not know is Invalid.
pub async fn app_store_unknown_lookup_is_invalid(store: &dyn AppStore, unknown: &str) -> Outcome {
    expect(
        "lookup(unknown)",
        store.lookup(unknown, StoreEnvironment::Sandbox).await,
        StoreError::Invalid,
    )
}

/// `signed` verifies, and `lookup` of its original transaction returns the same product and ids.
pub async fn app_store_verified_then_looked_up(store: &dyn AppStore, signed: &str) -> Outcome {
    let t = store
        .verify_transaction(signed)
        .await
        .map_err(|e| format!("verify_transaction: {e}"))?;
    let original = if t.original_transaction_id.is_empty() {
        t.transaction_id.clone()
    } else {
        t.original_transaction_id.clone()
    };
    let s = store
        .lookup(&original, t.environment)
        .await
        .map_err(|e| format!("lookup: {e}"))?;
    if s.original_transaction_id != original || s.product_id != t.product_id {
        return Err(format!("lookup returned {s:?} for {t:?}"));
    }
    Ok(())
}

/// A push without a valid bearer token is refused.
pub async fn google_play_rejects_bad_push(store: &dyn GooglePlay) -> Outcome {
    for auth in ["", "Bearer", "Basic abc", "Bearer not-a-token"] {
        if store.verify_push(auth).await {
            return Err(format!("verify_push({auth:?}) accepted"));
        }
    }
    Ok(())
}

/// A purchase token Play does not know is Invalid for every call.
pub async fn google_play_unknown_token_is_invalid(
    store: &dyn GooglePlay,
    unknown: &str,
) -> Outcome {
    expect(
        "subscription(unknown)",
        store.subscription(unknown).await,
        StoreError::Invalid,
    )?;
    expect(
        "product(unknown)",
        store.product("product", unknown).await,
        StoreError::Invalid,
    )?;
    expect(
        "acknowledge(unknown)",
        store.acknowledge("product", unknown).await,
        StoreError::Invalid,
    )
}

/// A known subscription token comes back with itself as the original transaction id.
pub async fn google_play_subscription_keeps_token(store: &dyn GooglePlay, token: &str) -> Outcome {
    let s = store
        .subscription(token)
        .await
        .map_err(|e| format!("subscription: {e}"))?;
    if s.original_transaction_id != token {
        return Err(format!(
            "original_transaction_id {:?}",
            s.original_transaction_id
        ));
    }
    store
        .acknowledge(&s.product_id, token)
        .await
        .map_err(|e| format!("acknowledge: {e}"))
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: app_store_rejects_garbage on fake, appstore"]
    fn app_store_rejects_garbage() {}

    #[test]
    #[ignore = "test ticket: app_store_unknown_lookup_is_invalid on fake, appstore (recorded 404)"]
    fn app_store_unknown_lookup() {}

    #[test]
    #[ignore = "test ticket: app_store_verified_then_looked_up on fake, appstore (recorded statuses)"]
    fn app_store_verified_then_looked_up() {}

    #[test]
    #[ignore = "test ticket: google_play_rejects_bad_push on fake, googleplay"]
    fn google_play_rejects_bad_push() {}

    #[test]
    #[ignore = "test ticket: google_play_unknown_token_is_invalid on fake, googleplay (recorded 404 / 410)"]
    fn google_play_unknown_token() {}

    #[test]
    #[ignore = "test ticket: google_play_subscription_keeps_token on fake, googleplay (recorded subscriptionsv2)"]
    fn google_play_subscription_keeps_token() {}
}
