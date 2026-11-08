//! The plan catalog (SUB-1..5, Go `model/catalog.go`): one paid tier, three periods. Product ids
//! are the store product ids (`bp_premium_<months>m`); prices come from the store.

use rb_kernel_core::enums::{Entitlement, SubscriptionPeriod, SubscriptionTier};

/// One product of the paywall.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Product {
    pub id: String,
    pub tier: SubscriptionTier,
    pub period: SubscriptionPeriod,
}

/// The paywall products, shortest period first.
pub fn products() -> Vec<Product> {
    [
        SubscriptionPeriod::Month1,
        SubscriptionPeriod::Month6,
        SubscriptionPeriod::Month12,
    ]
    .into_iter()
    .map(|period| Product {
        id: format!("bp_premium_{}m", period.months()),
        tier: SubscriptionTier::Premium,
        period,
    })
    .collect()
}

/// The product with store id `id`.
pub fn product(id: &str) -> Option<Product> {
    products().into_iter().find(|p| p.id == id)
}

/// The rank of a tier: the best current entitlement wins (Go `TierRank`).
pub fn rank(tier: &str) -> u8 {
    if tier == SubscriptionTier::Premium.as_str() {
        1
    } else {
        0
    }
}

/// The features of a tier (Go `TierEntitlements`).
pub fn features(tier: SubscriptionTier) -> &'static [Entitlement] {
    match tier {
        SubscriptionTier::Free => &[],
        SubscriptionTier::Premium => &[Entitlement::Premium],
    }
}

/// A stored tier; an unknown value reads as FREE.
pub fn tier(s: &str) -> SubscriptionTier {
    if s == SubscriptionTier::Premium.as_str() {
        SubscriptionTier::Premium
    } else {
        SubscriptionTier::Free
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: domain: the catalog is bp_premium_1m, bp_premium_6m, bp_premium_12m on PREMIUM with 1, 6, 12 months; product() finds only those"]
    fn catalog_products() {}
}
