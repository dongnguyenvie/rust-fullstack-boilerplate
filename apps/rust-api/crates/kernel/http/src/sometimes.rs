//! [`Sometimes`]: the field of a PATCH body that tells "left out" from "set to null" (ENG-604).
//!
//! ```ignore
//! #[derive(Debug, Deserialize, ToSchema, Validate)]
//! #[serde(rename_all = "camelCase", deny_unknown_fields)]
//! pub struct UpdateThingInput {
//!     // `default` is required: without it a left-out field reads as `Null`.
//!     #[serde(default)]
//!     #[schema(value_type = Option<String>, max_length = 100)]
//!     #[validate(length(max = 100))]
//!     name: Sometimes<String>,
//! }
//! ```
//!
//! Rules run on a [`Sometimes::Value`] only (absent and null pass), like on an `Option`. The use
//! case receives [`Sometimes::into_patch`]: `None` leaves the column, `Some(None)` clears it.
//! Without a `#[schema(value_type = Option<T>)]` the derive does not compile, which is on purpose:
//! the contract shows the field as an optional, nullable `T`.

use std::borrow::Cow;

use serde::{Deserialize, Deserializer, Serialize, Serializer};
use validator::{
    AsRegex, Validate, ValidateEmail, ValidateLength, ValidateRange, ValidateRegex,
    ValidationErrors,
};

/// A PATCH field: left out, sent as `null`, or sent with a value.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub enum Sometimes<T> {
    /// Left out of the body: keep what is stored.
    #[default]
    Absent,
    /// Sent as `null`: clear it.
    Null,
    /// Sent with a value: set it.
    Value(T),
}

impl<T> Sometimes<T> {
    /// Whether the field was left out.
    pub fn is_absent(&self) -> bool {
        matches!(self, Self::Absent)
    }

    /// The value, if one was sent.
    pub fn value(&self) -> Option<&T> {
        match self {
            Self::Value(v) => Some(v),
            _ => None,
        }
    }

    /// The change for the use case: `None` keep, `Some(None)` clear, `Some(Some(v))` set (the
    /// `Option<Option<T>>` the `app` layer takes).
    pub fn into_patch(self) -> Option<Option<T>> {
        match self {
            Self::Absent => None,
            Self::Null => Some(None),
            Self::Value(v) => Some(Some(v)),
        }
    }

    /// Maps the value.
    pub fn map<U>(self, f: impl FnOnce(T) -> U) -> Sometimes<U> {
        match self {
            Self::Absent => Sometimes::Absent,
            Self::Null => Sometimes::Null,
            Self::Value(v) => Sometimes::Value(f(v)),
        }
    }
}

impl<'de, T: Deserialize<'de>> Deserialize<'de> for Sometimes<T> {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        // Only a present field reaches here (with `#[serde(default)]`): null or a value.
        Ok(match Option::<T>::deserialize(d)? {
            None => Self::Null,
            Some(v) => Self::Value(v),
        })
    }
}

impl<T: Serialize> Serialize for Sometimes<T> {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        self.value().serialize(s)
    }
}

impl<T: ValidateLength<u64>> ValidateLength<u64> for Sometimes<T> {
    fn length(&self) -> Option<u64> {
        self.value().and_then(ValidateLength::length)
    }
}

impl<N, T: ValidateRange<N>> ValidateRange<N> for Sometimes<T> {
    fn greater_than(&self, max: N) -> Option<bool> {
        self.value().and_then(|v| v.greater_than(max))
    }

    fn less_than(&self, min: N) -> Option<bool> {
        self.value().and_then(|v| v.less_than(min))
    }
}

impl<T: ValidateEmail> ValidateEmail for Sometimes<T> {
    fn as_email_string(&self) -> Option<Cow<'_, str>> {
        self.value().and_then(ValidateEmail::as_email_string)
    }
}

impl<T: ValidateRegex> ValidateRegex for Sometimes<T> {
    fn validate_regex(&self, regex: impl AsRegex) -> bool {
        self.value().is_none_or(|v| v.validate_regex(regex))
    }
}

impl<T: Validate> Validate for Sometimes<T> {
    fn validate(&self) -> Result<(), ValidationErrors> {
        self.value().map_or(Ok(()), Validate::validate)
    }
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)]
    use serde::Deserialize;
    use utoipa::{PartialSchema, ToSchema};
    use validator::Validate;

    use super::Sometimes;

    #[derive(Debug, Deserialize, ToSchema, Validate)]
    #[serde(rename_all = "camelCase", deny_unknown_fields)]
    struct Patch {
        #[serde(default)]
        #[schema(value_type = Option<String>, max_length = 3)]
        #[validate(length(max = 3), email)]
        first_name: Sometimes<String>,
        #[serde(default)]
        #[schema(value_type = Option<i64>)]
        #[validate(range(min = 1))]
        age: Sometimes<i64>,
    }

    fn parse(s: &str) -> Patch {
        serde_json::from_str(s).unwrap()
    }

    #[test]
    fn tri_state() {
        let p = parse("{}");
        assert_eq!(p.first_name, Sometimes::Absent);
        assert!(p.first_name.is_absent());
        assert_eq!(p.age.into_patch(), None);
        let p = parse(r#"{"firstName": null, "age": 3}"#);
        assert_eq!(p.first_name.clone().into_patch(), Some(None));
        assert_eq!(p.age.into_patch(), Some(Some(3)));
        assert_eq!(p.age.map(|a| a * 2), Sometimes::Value(6));
        assert!(serde_json::from_str::<Patch>(r#"{"firstName": 5}"#).is_err());
        assert_eq!(
            serde_json::to_value(Sometimes::Value("a")).unwrap(),
            serde_json::json!("a")
        );
        assert_eq!(
            serde_json::to_value(Sometimes::<i32>::Null).unwrap(),
            serde_json::Value::Null
        );
    }

    #[test]
    fn rules_apply_to_a_value_only() {
        assert!(parse("{}").validate().is_ok());
        assert!(
            parse(r#"{"firstName": null, "age": null}"#)
                .validate()
                .is_ok()
        );
        assert!(parse(r#"{"firstName": "a@b"}"#).validate().is_ok());
        let errs = parse(r#"{"firstName": "toolong", "age": 0}"#)
            .validate()
            .unwrap_err();
        let fields = rb_kernel_core::validate::field_errors("body", &errs);
        let got: Vec<_> = fields
            .iter()
            .map(|f| (f.location.as_deref().unwrap(), f.code.unwrap().as_str()))
            .collect();
        assert_eq!(
            got,
            [
                ("body.age", "RANGE"),
                ("body.firstName", "LENGTH"),
                ("body.firstName", "EMAIL")
            ]
        );
    }

    #[test]
    fn schema_is_an_optional_nullable_value() {
        let v = serde_json::to_value(<Patch as PartialSchema>::schema()).unwrap();
        assert!(v.get("required").is_none(), "{v}");
        let name = &v["properties"]["firstName"];
        assert_eq!(name["maxLength"], 3, "{v}");
        assert!(name.to_string().contains("null"), "{v}");
    }
}
