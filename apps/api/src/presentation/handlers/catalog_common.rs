//! Pieces shared by the catalog handlers: error mapping, JSON field shapes
//! and the conductor-view rule.

use std::collections::HashMap;

use axum::http::StatusCode;
use serde::{Deserialize, Deserializer};
use serde_json::Value;

use crate::application::catalog::DataError;
use crate::domain::catalog::patch::{DatesInput, FieldInput};
use crate::domain::catalog::resolve_choir_id;
use crate::domain::session::{Role, Session};
use crate::presentation::error::ApiError;

impl From<DataError> for ApiError {
    fn from(value: DataError) -> Self {
        match value {
            DataError::Validation(message) => ApiError::new(StatusCode::BAD_REQUEST, &message),
            DataError::NotFound(message) => ApiError::new(StatusCode::NOT_FOUND, &message),
            DataError::Conflict(message) => ApiError::new(StatusCode::CONFLICT, &message),
            DataError::Repository(error) => ApiError::from(error),
        }
    }
}

/// Deserializer for `Option<Option<T>>`: absent = `None`, `null` = `Some(None)`.
pub fn double_option<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

pub fn field_input(raw: Option<Option<Value>>) -> FieldInput {
    match raw {
        None => FieldInput::Absent,
        Some(None) | Some(Some(Value::Null)) => FieldInput::Null,
        Some(Some(Value::String(text))) => FieldInput::Text(text),
        Some(Some(_)) => FieldInput::Invalid,
    }
}

pub fn dates_input(raw: Option<Option<Value>>) -> DatesInput {
    match raw {
        None => DatesInput::Absent,
        Some(Some(Value::Array(items))) => {
            let mut dates = Vec::with_capacity(items.len());
            for item in items {
                match item {
                    Value::String(text) => dates.push(text),
                    _ => return DatesInput::Invalid,
                }
            }
            DatesInput::List(dates)
        }
        Some(_) => DatesInput::Invalid,
    }
}

/// A text field of a loosely typed body: a non-string value becomes `""`, so
/// the use case answers with its "required" message.
pub fn lenient_text(raw: Option<Value>) -> Option<String> {
    match raw {
        None | Some(Value::Null) => None,
        Some(Value::String(text)) => Some(text),
        Some(_) => Some(String::new()),
    }
}

/// Only a string counts; anything else is the same as missing.
pub fn string_only(raw: Option<Value>) -> Option<String> {
    match raw {
        Some(Value::String(text)) => Some(text),
        _ => None,
    }
}

/// `?choirId=` trimmed, `default` when empty.
pub fn query_choir_id(query: &HashMap<String, String>) -> String {
    resolve_choir_id(query.get("choirId").map(String::as_str))
}

pub fn is_conductor_session(session: &Session) -> bool {
    session.role == Role::Conductor && session.mode == Role::Conductor
}

/// Conductor view of a list route: conductor session in conductor mode and no
/// `audience=chorister` query.
pub fn conductor_view(session: &Session, query: &HashMap<String, String>) -> bool {
    query.get("audience").map(String::as_str) != Some("chorister") && is_conductor_session(session)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;
    use serde_json::json;

    #[derive(Deserialize)]
    struct Probe {
        #[serde(default, deserialize_with = "double_option")]
        value: Option<Option<String>>,
    }

    #[test]
    fn double_option_tells_absent_from_null() {
        let absent: Probe = serde_json::from_value(json!({})).unwrap();
        let null: Probe = serde_json::from_value(json!({"value": null})).unwrap();
        let set: Probe = serde_json::from_value(json!({"value": "x"})).unwrap();
        assert_eq!(absent.value, None);
        assert_eq!(null.value, Some(None));
        assert_eq!(set.value, Some(Some("x".to_string())));
    }

    #[test]
    fn field_input_shapes() {
        assert_eq!(field_input(None), FieldInput::Absent);
        assert_eq!(field_input(Some(None)), FieldInput::Null);
        assert_eq!(field_input(Some(Some(json!("a")))), FieldInput::Text("a".into()));
        assert_eq!(field_input(Some(Some(json!(5)))), FieldInput::Invalid);
        assert_eq!(field_input(Some(Some(json!({"$ne": 1})))), FieldInput::Invalid);
    }

    #[test]
    fn dates_input_shapes() {
        assert_eq!(dates_input(None), DatesInput::Absent);
        assert_eq!(dates_input(Some(None)), DatesInput::Invalid);
        assert_eq!(dates_input(Some(Some(json!(["2026-01-01"])))), DatesInput::List(vec!["2026-01-01".into()]));
        assert_eq!(dates_input(Some(Some(json!(["2026-01-01", 3])))), DatesInput::Invalid);
        assert_eq!(dates_input(Some(Some(json!("2026-01-01")))), DatesInput::Invalid);
    }

    #[test]
    fn text_helpers() {
        assert_eq!(lenient_text(None), None);
        assert_eq!(lenient_text(Some(json!(null))), None);
        assert_eq!(lenient_text(Some(json!("a"))), Some("a".into()));
        assert_eq!(lenient_text(Some(json!(1))), Some(String::new()));
        assert_eq!(string_only(Some(json!(1))), None);
        assert_eq!(string_only(Some(json!("a"))), Some("a".into()));
    }

    #[test]
    fn query_choir_id_defaults_and_trims() {
        let mut query = HashMap::new();
        assert_eq!(query_choir_id(&query), "default");
        query.insert("choirId".to_string(), " ipb ".to_string());
        assert_eq!(query_choir_id(&query), "ipb");
    }
}
