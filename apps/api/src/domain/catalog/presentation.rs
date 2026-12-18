use serde::{Deserialize, Serialize};
use serde_json::Number;

use super::lenient_vec;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PresentationSongRef {
    pub song_id: String,
    pub order: Number,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

fn default_order() -> Number {
    Number::from(1)
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Presentation {
    pub id: String,
    #[serde(default)]
    pub choir_id: String,
    #[serde(default)]
    pub name: String,
    /// `current`, `past`, `preparacao`, `publicada`, `realizada` or `arquivada`.
    /// The legacy API does not validate the value, so neither does this one.
    #[serde(default)]
    pub status: String,
    #[serde(default = "default_order")]
    pub order: Number,
    #[serde(default)]
    pub drive_url: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub published: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub songs: Option<Vec<PresentationSongRef>>,
    /// Legacy single date. Mirrors `dates[0]`.
    #[serde(default)]
    pub date: Option<String>,
    #[serde(default, deserialize_with = "lenient_vec")]
    pub dates: Vec<String>,
    #[serde(default)]
    pub time: Option<String>,
    #[serde(default)]
    pub active_from: Option<String>,
    #[serde(default)]
    pub active_until: Option<String>,
}

impl Presentation {
    /// Legacy `toPresentation`: `dates` falls back to `[date]`; `date` falls
    /// back to `dates[0]`.
    pub fn normalized(mut self) -> Self {
        let dates = if !self.dates.is_empty() {
            let mut unique: Vec<String> = Vec::new();
            for date in std::mem::take(&mut self.dates) {
                if !unique.contains(&date) {
                    unique.push(date);
                }
            }
            unique.sort();
            unique
        } else {
            self.date.iter().cloned().collect()
        };
        if self.date.is_none() {
            self.date = dates.first().cloned();
        }
        self.dates = dates;
        self
    }

    /// Dates the presentation currently has (stored `dates`, or the legacy `date`).
    pub fn effective_dates(&self) -> Vec<String> {
        if !self.dates.is_empty() {
            self.dates.clone()
        } else {
            self.date.iter().cloned().collect()
        }
    }
}

/// `activeUntil` must not be earlier than `activeFrom` (string compare of `YYYY-MM-DD`).
pub fn period_is_inverted(from: Option<&str>, until: Option<&str>) -> bool {
    matches!((from, until), (Some(from), Some(until)) if until < from)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> Presentation {
        Presentation {
            id: "p".into(),
            choir_id: "default".into(),
            name: "Sunday".into(),
            status: "current".into(),
            order: Number::from(1),
            drive_url: None,
            published: None,
            songs: None,
            date: None,
            dates: vec![],
            time: None,
            active_from: None,
            active_until: None,
        }
    }

    #[test]
    fn dates_fall_back_to_the_legacy_date() {
        let mut p = base();
        p.date = Some("2026-02-01".into());
        let p = p.normalized();
        assert_eq!(p.dates, vec!["2026-02-01".to_string()]);
        assert_eq!(p.date.as_deref(), Some("2026-02-01"));
    }

    #[test]
    fn date_falls_back_to_the_first_date() {
        let mut p = base();
        p.dates = vec!["2026-03-01".into(), "2026-02-01".into(), "2026-02-01".into()];
        let p = p.normalized();
        assert_eq!(p.dates, vec!["2026-02-01".to_string(), "2026-03-01".to_string()]);
        assert_eq!(p.date.as_deref(), Some("2026-02-01"));
    }

    #[test]
    fn no_dates_stay_empty() {
        let p = base().normalized();
        assert!(p.dates.is_empty());
        assert_eq!(p.date, None);
    }

    #[test]
    fn inverted_period_is_detected() {
        assert!(period_is_inverted(Some("2026-02-02"), Some("2026-02-01")));
        assert!(!period_is_inverted(Some("2026-02-01"), Some("2026-02-01")));
        assert!(!period_is_inverted(None, Some("2026-02-01")));
        assert!(!period_is_inverted(Some("2026-02-01"), None));
    }

    #[test]
    fn json_keeps_camel_case_and_skips_absent_optionals() {
        let json = serde_json::to_value(base()).unwrap();
        assert_eq!(json["driveUrl"], serde_json::Value::Null);
        assert!(json.get("published").is_none());
        assert!(json.get("songs").is_none());
        assert_eq!(json["choirId"], "default");
    }
}
