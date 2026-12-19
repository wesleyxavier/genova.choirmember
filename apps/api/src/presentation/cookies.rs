use axum::http::{header, HeaderMap};

use crate::domain::session::ClientMode;

pub const SESSION_COOKIE: &str = "coral_session";
/// Cookie of the previous `iron-session` implementation. Never accepted.
pub const LEGACY_COOKIE: &str = "choirmember_regente_session";
const PWA_COOKIE_MAX_AGE_SECONDS: u64 = 365 * 24 * 60 * 60;

/// Reads a cookie value by name from every `Cookie` header.
pub fn read_cookie(headers: &HeaderMap, name: &str) -> Option<String> {
    for value in headers.get_all(header::COOKIE) {
        let Ok(text) = value.to_str() else { continue };
        for part in text.split(';') {
            if let Some((key, val)) = part.trim().split_once('=') {
                if key == name {
                    return Some(val.to_string());
                }
            }
        }
    }
    None
}

fn attributes(secure: bool) -> String {
    let mut attrs = String::from("; Path=/; HttpOnly; SameSite=Lax");
    if secure {
        attrs.push_str("; Secure");
    }
    attrs
}

/// `Set-Cookie` for a new session. The server stays the authority on expiry:
/// the PWA cookie just lives long enough to survive renewals.
pub fn session_cookie(raw_id: &str, client_mode: ClientMode, secure: bool) -> String {
    let max_age = match client_mode {
        ClientMode::Web => String::new(),
        ClientMode::PwaStandalone => format!("; Max-Age={PWA_COOKIE_MAX_AGE_SECONDS}"),
    };
    format!("{SESSION_COOKIE}={raw_id}{max_age}{}", attributes(secure))
}

pub fn expire_cookie(name: &str, secure: bool) -> String {
    format!("{name}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT{}", attributes(secure))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    #[test]
    fn reads_named_cookie() {
        let mut headers = HeaderMap::new();
        headers.insert(header::COOKIE, HeaderValue::from_static("a=1; coral_session=abc; b=2"));
        assert_eq!(read_cookie(&headers, SESSION_COOKIE).as_deref(), Some("abc"));
        assert_eq!(read_cookie(&headers, "missing"), None);
    }

    #[test]
    fn session_cookie_flags() {
        let c = session_cookie("id", ClientMode::Web, true);
        assert!(c.contains("HttpOnly") && c.contains("SameSite=Lax") && c.contains("Secure") && c.contains("Path=/"));
        assert!(!c.contains("Max-Age"));
        let c = session_cookie("id", ClientMode::PwaStandalone, false);
        assert!(!c.contains("Secure") && c.contains("Max-Age="));
    }

    #[test]
    fn expire_cookie_has_zero_max_age() {
        assert!(expire_cookie(LEGACY_COOKIE, false).contains("Max-Age=0"));
    }
}
