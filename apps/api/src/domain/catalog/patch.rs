//! Optional fields of a partial update: absent, explicit `null`, or a value.

use super::dates::is_valid_date;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Patch<T> {
    /// Field absent: keep the stored value.
    Keep,
    /// `null` or empty string: clear the stored value.
    Clear,
    Set(T),
}

/// `None` = field absent, `Some(None)` = explicit `null`, `Some(Some(v))` = value.
impl<T> From<Option<Option<T>>> for Patch<T> {
    fn from(raw: Option<Option<T>>) -> Self {
        match raw {
            None => Patch::Keep,
            Some(None) => Patch::Clear,
            Some(Some(value)) => Patch::Set(value),
        }
    }
}

impl<T: Clone> Patch<T> {
    pub fn apply(&self, current: Option<T>) -> Option<T> {
        match self {
            Patch::Keep => current,
            Patch::Clear => None,
            Patch::Set(value) => Some(value.clone()),
        }
    }
}

/// Raw shape of a loosely typed JSON field.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum FieldInput {
    Absent,
    Null,
    Text(String),
    /// Any other JSON type (number, bool, array, object).
    Invalid,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct InvalidField;

/// Legacy `optionalField`: absent keeps, `null` or `""` clears, a string must
/// match `valid`, anything else is invalid.
pub fn optional_field(input: FieldInput, valid: fn(&str) -> bool) -> Result<Patch<String>, InvalidField> {
    match input {
        FieldInput::Absent => Ok(Patch::Keep),
        FieldInput::Null => Ok(Patch::Clear),
        FieldInput::Text(text) if text.is_empty() => Ok(Patch::Clear),
        FieldInput::Text(text) if valid(&text) => Ok(Patch::Set(text)),
        _ => Err(InvalidField),
    }
}

/// Raw shape of the `dates` field.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum DatesInput {
    Absent,
    /// `null`, not an array, or an array with a non-string entry.
    Invalid,
    List(Vec<String>),
}

/// Legacy `parseDatesField`. `Ok(None)` keeps the stored dates.
pub fn parse_dates(dates: DatesInput, single: &Patch<String>) -> Result<Option<Vec<String>>, InvalidField> {
    match dates {
        DatesInput::Invalid => Err(InvalidField),
        DatesInput::List(list) => {
            if list.is_empty() {
                return Err(InvalidField);
            }
            let mut cleaned: Vec<String> = Vec::new();
            for entry in list {
                if !is_valid_date(&entry) {
                    return Err(InvalidField);
                }
                if !cleaned.contains(&entry) {
                    cleaned.push(entry);
                }
            }
            cleaned.sort();
            Ok(Some(cleaned))
        }
        DatesInput::Absent => Ok(match single {
            Patch::Set(date) => Some(vec![date.clone()]),
            Patch::Clear => Some(Vec::new()),
            Patch::Keep => None,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn optional_field_rules() {
        assert_eq!(optional_field(FieldInput::Absent, is_valid_date), Ok(Patch::Keep));
        assert_eq!(optional_field(FieldInput::Null, is_valid_date), Ok(Patch::Clear));
        assert_eq!(optional_field(FieldInput::Text(String::new()), is_valid_date), Ok(Patch::Clear));
        assert_eq!(
            optional_field(FieldInput::Text("2026-01-02".into()), is_valid_date),
            Ok(Patch::Set("2026-01-02".into()))
        );
        assert!(optional_field(FieldInput::Text("nope".into()), is_valid_date).is_err());
        assert!(optional_field(FieldInput::Invalid, is_valid_date).is_err());
    }

    #[test]
    fn dates_are_deduplicated_and_sorted() {
        let got = parse_dates(
            DatesInput::List(vec!["2026-03-02".into(), "2026-01-01".into(), "2026-03-02".into()]),
            &Patch::Keep,
        );
        assert_eq!(got, Ok(Some(vec!["2026-01-01".to_string(), "2026-03-02".to_string()])));
    }

    #[test]
    fn dates_reject_empty_null_and_bad_entries() {
        assert!(parse_dates(DatesInput::List(vec![]), &Patch::Keep).is_err());
        assert!(parse_dates(DatesInput::Invalid, &Patch::Keep).is_err());
        assert!(parse_dates(DatesInput::List(vec!["2026-99-99".into()]), &Patch::Keep).is_err());
    }

    #[test]
    fn single_date_falls_back_when_dates_are_absent() {
        assert_eq!(parse_dates(DatesInput::Absent, &Patch::Keep), Ok(None));
        assert_eq!(parse_dates(DatesInput::Absent, &Patch::Clear), Ok(Some(vec![])));
        assert_eq!(
            parse_dates(DatesInput::Absent, &Patch::Set("2026-05-05".into())),
            Ok(Some(vec!["2026-05-05".to_string()]))
        );
    }

    #[test]
    fn patch_apply() {
        assert_eq!(Patch::Keep.apply(Some(1)), Some(1));
        assert_eq!(Patch::<i32>::Clear.apply(Some(1)), None);
        assert_eq!(Patch::Set(2).apply(Some(1)), Some(2));
    }
}
