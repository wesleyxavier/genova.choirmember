use time::{Duration, OffsetDateTime, UtcOffset};

/// ISO 8601 with milliseconds and `Z`, like JavaScript `toISOString()`.
pub fn iso_millis(value: OffsetDateTime) -> String {
    let t = value.to_offset(UtcOffset::UTC);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        t.year(),
        t.month() as u8,
        t.day(),
        t.hour(),
        t.minute(),
        t.second(),
        t.millisecond()
    )
}

/// Calendar date (`YYYY-MM-DD`) in `America/Sao_Paulo`.
/// Brazil has no daylight saving time since 2019, so the offset is a fixed UTC-3.
pub fn today_in_brasilia(now: OffsetDateTime) -> String {
    let t = (now + Duration::hours(-3)).to_offset(UtcOffset::UTC);
    format!("{:04}-{:02}-{:02}", t.year(), t.month() as u8, t.day())
}

fn all_digits(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|b| b.is_ascii_digit())
}

/// `YYYY-MM-DD` with month 01-12 and day 01-31 (same pattern as the legacy
/// regex; it does not check the real calendar).
pub fn is_valid_date(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
        return false;
    }
    let (year, month, day) = (&value[0..4], &value[5..7], &value[8..10]);
    if !(all_digits(year) && all_digits(month) && all_digits(day)) {
        return false;
    }
    let (month, day): (u32, u32) = (month.parse().unwrap_or(0), day.parse().unwrap_or(0));
    (1..=12).contains(&month) && (1..=31).contains(&day)
}

/// `HH:mm`, 00:00 to 23:59.
pub fn is_valid_time(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 5 || bytes[2] != b':' {
        return false;
    }
    let (hour, minute) = (&value[0..2], &value[3..5]);
    if !(all_digits(hour) && all_digits(minute)) {
        return false;
    }
    hour.parse::<u32>().unwrap_or(99) <= 23 && minute.parse::<u32>().unwrap_or(99) <= 59
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn iso_matches_javascript_format() {
        let t = OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap() + Duration::milliseconds(42);
        assert_eq!(iso_millis(t), "2027-01-15T08:00:00.042Z");
    }

    #[test]
    fn brasilia_date_uses_utc_minus_three() {
        // 2027-01-15T02:00:00Z is still 2027-01-14 in Brasilia.
        let t = OffsetDateTime::from_unix_timestamp(1_800_000_000 - 6 * 3600).unwrap();
        assert_eq!(today_in_brasilia(t), "2027-01-14");
        let t = OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap();
        assert_eq!(today_in_brasilia(t), "2027-01-15");
    }

    #[test]
    fn date_pattern_rules() {
        assert!(is_valid_date("2026-12-31"));
        assert!(!is_valid_date("2026-13-01"));
        assert!(!is_valid_date("2026-00-10"));
        assert!(!is_valid_date("2026-12-32"));
        assert!(!is_valid_date("2026-1-01"));
        assert!(!is_valid_date("26-12-01"));
        assert!(!is_valid_date("2026-12-0a"));
        assert!(!is_valid_date(""));
        assert!(!is_valid_date("2026-12-01T"));
    }

    #[test]
    fn time_pattern_rules() {
        assert!(is_valid_time("00:00"));
        assert!(is_valid_time("23:59"));
        assert!(!is_valid_time("24:00"));
        assert!(!is_valid_time("12:60"));
        assert!(!is_valid_time("1:30"));
        assert!(!is_valid_time("12-30"));
    }
}
