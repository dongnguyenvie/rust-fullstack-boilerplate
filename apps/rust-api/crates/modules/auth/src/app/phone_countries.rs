//! The SMS countries (Go `biz/phone_countries.go` and `biz/parse_phone.go`, ACC-150, ACC-151):
//! the phone pickers' list and the parse of a typed number, on libphonenumber's metadata.

use phonenumber::Mode;
use phonenumber::country::Id;
use phonenumber::metadata::DATABASE;
use rb_kernel_core::AppError;
use rb_mod_auth_port::ParsedPhone;

use super::UseCases;
use crate::domain::{invalid_phone, phone_country_not_allowed};

/// A country the phone pickers offer (Go `PhoneCountry`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PhoneCountry {
    /// ISO 3166-1 alpha-2.
    pub code: String,
    /// The calling code without `+`, e.g. `84`.
    pub dial_code: String,
}

impl UseCases {
    /// `SMS_ALLOWED_COUNTRIES` with their calling codes (Go `PhoneCountries`).
    pub fn phone_countries(&self) -> Vec<PhoneCountry> {
        self.allowed_countries()
            .iter()
            .map(|code| PhoneCountry {
                code: code.clone(),
                // Go `GetCountryCodeForRegion` answers 0 for an unknown region.
                dial_code: DATABASE
                    .by_id(code.as_str())
                    .map_or(0, |m| m.country_code())
                    .to_string(),
            })
            .collect()
    }

    /// The allowed countries; empty config means `VN` (Go `allowedCountries`).
    pub(crate) fn allowed_countries(&self) -> Vec<String> {
        if self.settings.allowed_countries.is_empty() {
            vec!["VN".to_owned()]
        } else {
            self.settings.allowed_countries.clone()
        }
    }

    /// Reads what the client typed (Go `ParsePhone`); `country` is the picked country, used when
    /// the text has no `+`. A number that does not parse or is not valid is `INVALID_PHONE`, one
    /// of a country not allowed `PHONE_COUNTRY_NOT_ALLOWED`.
    pub fn parse_phone(&self, raw: &str, country: &str) -> Result<ParsedPhone, AppError> {
        let region: Option<Id> = country.to_uppercase().parse().ok();
        let num = phonenumber::parse(region, raw.trim()).map_err(|_| invalid_phone())?;
        if !phonenumber::is_valid(&num) {
            return Err(invalid_phone());
        }
        let Some(region) = num.metadata(&DATABASE).map(|m| m.id().to_owned()) else {
            return Err(invalid_phone());
        };
        if region.is_empty() || region == "ZZ" || region == "001" {
            return Err(invalid_phone());
        }
        if !self.allowed_countries().contains(&region) {
            return Err(phone_country_not_allowed());
        }
        let national = num.national().value().to_string();
        let head: String = national.chars().take(4).collect();
        Ok(ParsedPhone {
            e164: num.format().mode(Mode::E164).to_string(),
            prefix: format!("{}{head}", num.code().value()),
            country: region,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: unit: phone_countries lists SMS_ALLOWED_COUNTRIES (VN when empty) with dial codes like Go"]
    fn phone_countries_list() {}

    #[test]
    #[ignore = "test ticket: unit: parse_phone matches Go for VN local and + numbers, INVALID_PHONE, PHONE_COUNTRY_NOT_ALLOWED, prefix"]
    fn parse_phone_parity() {}
}
