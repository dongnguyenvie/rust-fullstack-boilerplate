//! Entities and rules of the module (no IO): the settings row and its rules, the legal documents.

mod constants;
mod legal;
mod maintenance;
mod settings;
mod version;

pub use constants::{DEFAULT_LEGAL_LOCALE, UNPUBLISHED_LEGAL_VERSION};
pub use legal::{LegalDocument, Version};
pub use maintenance::{Maintenance, is_below_minimum, is_maintenance_active, maintenance_view};
pub use settings::Settings;
pub use version::is_below;
