use rb_kernel_core::enums::Locale;

/// Reported (and accepted) while no Terms / Privacy is published.
pub const UNPUBLISHED_LEGAL_VERSION: &str = "1";

/// The fallback of a legal document without the asked locale.
pub const DEFAULT_LEGAL_LOCALE: Locale = Locale::En;
