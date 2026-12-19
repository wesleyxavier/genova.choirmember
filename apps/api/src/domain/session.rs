use time::{Duration, OffsetDateTime};

/// Inactivity window for `ClientMode::Web` sessions.
pub const WEB_INACTIVITY: Duration = Duration::minutes(15);
/// Lifetime of a `ClientMode::PwaStandalone` session.
pub const PWA_LIFETIME: Duration = Duration::days(30);
/// A PWA session is renewed when this much time (or less) remains.
pub const PWA_RENEWAL_WINDOW: Duration = Duration::days(5);
/// Default cap of active sessions per account.
pub const DEFAULT_MAX_SESSIONS_PER_ACCOUNT: u32 = 20;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    Conductor,
    Chorister,
}

impl Role {
    pub fn as_str(self) -> &'static str {
        match self {
            Role::Conductor => "conductor",
            Role::Chorister => "chorister",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "conductor" => Some(Role::Conductor),
            "chorister" => Some(Role::Chorister),
            _ => None,
        }
    }
}

/// View mode selected by the user. A chorister is always in chorister mode.
pub type ViewMode = Role;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ClientMode {
    Web,
    PwaStandalone,
}

impl ClientMode {
    pub fn as_str(self) -> &'static str {
        match self {
            ClientMode::Web => "web",
            ClientMode::PwaStandalone => "pwa_standalone",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "web" => Some(ClientMode::Web),
            "pwa_standalone" => Some(ClientMode::PwaStandalone),
            _ => None,
        }
    }
}

/// Truncates to millisecond precision, the precision stored by MongoDB.
pub fn truncate_to_millis(value: OffsetDateTime) -> OffsetDateTime {
    let millis = value.unix_timestamp_nanos() / 1_000_000;
    OffsetDateTime::from_unix_timestamp_nanos(millis * 1_000_000).unwrap_or(value)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Session {
    /// HMAC-SHA256 of the opaque session id. The raw id only lives in the cookie.
    pub id_hash: String,
    pub role: Role,
    pub mode: ViewMode,
    pub email: String,
    pub client_mode: ClientMode,
    pub device_id: String,
    pub created_at: OffsetDateTime,
    pub last_activity_at: OffsetDateTime,
    pub expires_at: OffsetDateTime,
}

/// Expiry timestamp for a session whose last activity happened at `activity`.
pub fn expiry_for(client_mode: ClientMode, activity: OffsetDateTime) -> OffsetDateTime {
    match client_mode {
        ClientMode::Web => activity + WEB_INACTIVITY,
        ClientMode::PwaStandalone => activity + PWA_LIFETIME,
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Renewal {
    pub from: OffsetDateTime,
    pub to: OffsetDateTime,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SessionDecision {
    Expired,
    /// The session is valid. `renewal` is set when `expires_at` must move.
    Valid { renewal: Option<Renewal> },
}

impl Session {
    /// Applies the lifecycle rules at instant `now`. Limits are inclusive.
    pub fn evaluate(&self, now: OffsetDateTime) -> SessionDecision {
        match self.client_mode {
            ClientMode::Web => {
                if now - self.last_activity_at > WEB_INACTIVITY {
                    return SessionDecision::Expired;
                }
                SessionDecision::Valid {
                    renewal: Some(Renewal {
                        from: self.expires_at,
                        to: truncate_to_millis(now + WEB_INACTIVITY),
                    }),
                }
            }
            ClientMode::PwaStandalone => {
                if now > self.expires_at {
                    return SessionDecision::Expired;
                }
                if self.expires_at - now <= PWA_RENEWAL_WINDOW {
                    SessionDecision::Valid {
                        renewal: Some(Renewal {
                            from: self.expires_at,
                            to: truncate_to_millis(now + PWA_LIFETIME),
                        }),
                    }
                } else {
                    SessionDecision::Valid { renewal: None }
                }
            }
        }
    }
}

/// Validates a `device_id`: it MUST be a UUID v4. Returns the canonical form.
pub fn normalize_device_id(raw: &str) -> Option<String> {
    let parsed = uuid::Uuid::parse_str(raw).ok()?;
    if parsed.get_version_num() != 4 || parsed.get_variant() != uuid::Variant::RFC4122 {
        return None;
    }
    Some(parsed.hyphenated().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(secs: i64) -> OffsetDateTime {
        OffsetDateTime::from_unix_timestamp(1_800_000_000 + secs).unwrap()
    }

    fn session(mode: ClientMode, last_activity: OffsetDateTime, expires: OffsetDateTime) -> Session {
        Session {
            id_hash: "h".into(),
            role: Role::Conductor,
            mode: Role::Conductor,
            email: "a@b.c".into(),
            client_mode: mode,
            device_id: "d".into(),
            created_at: last_activity,
            last_activity_at: last_activity,
            expires_at: expires,
        }
    }

    fn web(idle: Duration) -> SessionDecision {
        let now = at(100_000);
        let last = now - idle;
        session(ClientMode::Web, last, last + WEB_INACTIVITY).evaluate(now)
    }

    fn pwa(remaining: Duration) -> SessionDecision {
        let now = at(100_000);
        session(ClientMode::PwaStandalone, now - Duration::days(1), now + remaining).evaluate(now)
    }

    #[test]
    fn web_valid_at_10_minutes() {
        assert!(matches!(web(Duration::minutes(10)), SessionDecision::Valid { .. }));
    }

    #[test]
    fn web_limit_is_inclusive_at_15_minutes() {
        assert!(matches!(web(Duration::minutes(15)), SessionDecision::Valid { .. }));
    }

    #[test]
    fn web_expired_at_16_minutes() {
        assert_eq!(web(Duration::minutes(16)), SessionDecision::Expired);
    }

    #[test]
    fn pwa_renews_with_4_days_left() {
        match pwa(Duration::days(4)) {
            SessionDecision::Valid { renewal: Some(r) } => {
                assert_eq!(r.to, at(100_000) + PWA_LIFETIME)
            }
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn pwa_renews_at_exactly_5_days_left() {
        assert!(matches!(pwa(Duration::days(5)), SessionDecision::Valid { renewal: Some(_) }));
    }

    #[test]
    fn pwa_does_not_renew_with_6_days_left() {
        assert_eq!(pwa(Duration::days(6)), SessionDecision::Valid { renewal: None });
    }

    #[test]
    fn pwa_does_not_renew_with_20_days_left() {
        assert_eq!(pwa(Duration::days(20)), SessionDecision::Valid { renewal: None });
    }

    #[test]
    fn pwa_expired_is_not_renewed() {
        assert_eq!(pwa(Duration::seconds(-1)), SessionDecision::Expired);
    }

    #[test]
    fn pwa_ignores_the_15_minute_rule() {
        let now = at(100_000);
        let s = session(ClientMode::PwaStandalone, now - Duration::hours(3), now + Duration::days(20));
        assert_eq!(s.evaluate(now), SessionDecision::Valid { renewal: None });
    }

    #[test]
    fn device_id_accepts_only_uuid_v4() {
        assert!(normalize_device_id("3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e").is_some());
        assert!(normalize_device_id("not-a-uuid").is_none());
        // version 1 UUID
        assert!(normalize_device_id("c232ab00-9414-11ec-b3c8-9f6bdeced846").is_none());
        assert!(normalize_device_id("").is_none());
    }

    #[test]
    fn modes_parse_only_known_values() {
        assert_eq!(ClientMode::parse("web"), Some(ClientMode::Web));
        assert_eq!(ClientMode::parse("pwa_standalone"), Some(ClientMode::PwaStandalone));
        assert_eq!(ClientMode::parse("other"), None);
    }
}
