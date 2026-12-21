use std::path::PathBuf;

use thiserror::Error;

use crate::application::credentials::Account;
use crate::domain::session::{Role, DEFAULT_MAX_SESSIONS_PER_ACCOUNT};

pub const MIN_SESSION_SECRET_LEN: usize = 32;
pub const DEFAULT_APPWRITE_VERIFY_TIMEOUT_SECS: u64 = 5;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CatalogStoreKind {
    Postgres,
    Mongo,
    Memory,
}

impl CatalogStoreKind {
    pub fn parse(value: &str) -> Option<Self> {
        match value.trim().to_ascii_lowercase().as_str() {
            "postgres" | "postgresql" | "pg" => Some(Self::Postgres),
            "mongo" | "mongodb" => Some(Self::Mongo),
            "memory" | "mem" => Some(Self::Memory),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileStoreKind {
    Blob,
    Local,
    Memory,
}

impl FileStoreKind {
    pub fn parse(value: &str) -> Option<Self> {
        match value.trim().to_ascii_lowercase().as_str() {
            "blob" | "vercel-blob" | "vercel" => Some(Self::Blob),
            "local" | "emulator" => Some(Self::Local),
            "memory" | "mem" => Some(Self::Memory),
            _ => None,
        }
    }
}

#[derive(Debug, Error, PartialEq, Eq)]
pub enum ConfigError {
    #[error("SESSION_SECRET is missing")]
    SessionSecretMissing,
    #[error("SESSION_SECRET must have at least 32 characters")]
    SessionSecretTooShort,
    #[error("{0} must be a valid number")]
    InvalidNumber(&'static str),
    #[error("APP_URL is not a valid http(s) URL")]
    InvalidAppUrl,
    #[error("CATALOG_STORE must be 'postgres', 'mongo' or 'memory'")]
    InvalidCatalogStore,
    #[error("DATABASE_URL is required when CATALOG_STORE=postgres")]
    DatabaseUrlMissing,
    #[error("FILE_STORE must be 'blob', 'local' or 'memory'")]
    InvalidFileStore,
    #[error("BLOB_READ_WRITE_TOKEN is required when FILE_STORE=blob")]
    BlobTokenMissing,
    #[error("BLOB_EMULATOR_URL is required when FILE_STORE=local")]
    BlobEmulatorUrlMissing,
}

/// Optional Appwrite Auth configuration. `Debug` hides `keepalive_api_key`.
#[derive(Clone, PartialEq, Eq)]
pub struct AppwriteConfig {
    pub endpoint: String,
    pub project_id: String,
    pub keepalive_api_key: Option<String>,
    pub verify_timeout_secs: u64,
}

impl std::fmt::Debug for AppwriteConfig {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AppwriteConfig")
            .field("endpoint", &self.endpoint)
            .field("project_id", &self.project_id)
            .field("keepalive_configured", &self.keepalive_api_key.is_some())
            .field("verify_timeout_secs", &self.verify_timeout_secs)
            .finish()
    }
}

/// Runtime configuration read from the environment. `Debug` hides secrets.
#[derive(Clone)]
pub struct Config {
    pub port: u16,
    pub mongodb_uri: String,
    pub catalog_store: CatalogStoreKind,
    pub database_url: Option<String>,
    pub file_store: FileStoreKind,
    pub blob_read_write_token: Option<String>,
    pub blob_store_id: Option<String>,
    pub blob_emulator_url: Option<String>,
    pub cron_secret: Option<String>,
    pub appwrite: Option<AppwriteConfig>,
    /// Bootstrap conductor email (`REGENTE_EMAIL`), independent of `REGENTE_PIN`.
    pub regente_email: Option<String>,
    /// Public URL as configured (for example `https://coral.example`).
    pub app_url: String,
    /// `APP_URL` reduced to `scheme://host[:port]`.
    pub app_origin: String,
    pub cors_allowed_origins: Vec<String>,
    pub session_secret: String,
    pub accounts: Vec<Account>,
    pub max_sessions_per_account: u32,
    pub default_coral_slug: String,
    pub api_base_url: String,
    pub static_dir: PathBuf,
}

impl std::fmt::Debug for Config {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Config")
            .field("port", &self.port)
            .field("catalog_store", &self.catalog_store)
            .field("file_store", &self.file_store)
            .field("appwrite", &self.appwrite)
            .field("app_origin", &self.app_origin)
            .field("cors_allowed_origins", &self.cors_allowed_origins)
            .field("max_sessions_per_account", &self.max_sessions_per_account)
            .field("default_coral_slug", &self.default_coral_slug)
            .finish_non_exhaustive()
    }
}

/// Reduces a URL to its origin: `scheme://host[:port]`, lowercase, no path.
pub fn origin_of(url: &str) -> Option<String> {
    let url = url.trim();
    let (scheme, rest) = url.split_once("://")?;
    let scheme = scheme.to_ascii_lowercase();
    if scheme != "http" && scheme != "https" {
        return None;
    }
    let authority = rest.split(['/', '?', '#']).next()?;
    let authority = authority.rsplit('@').next()?;
    if authority.is_empty() {
        return None;
    }
    Some(format!("{scheme}://{}", authority.to_ascii_lowercase()))
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|name| std::env::var(name).ok())
    }

    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, ConfigError> {
        let get = |name: &str| lookup(name).map(|v| v.trim().to_string()).filter(|v| !v.is_empty());

        let session_secret = lookup("SESSION_SECRET").unwrap_or_default();
        if session_secret.is_empty() {
            return Err(ConfigError::SessionSecretMissing);
        }
        if session_secret.chars().count() < MIN_SESSION_SECRET_LEN {
            return Err(ConfigError::SessionSecretTooShort);
        }

        let port = match get("PORT") {
            Some(v) => v.parse().map_err(|_| ConfigError::InvalidNumber("PORT"))?,
            None => 8080,
        };
        let max_sessions_per_account = match get("MAX_SESSIONS_PER_ACCOUNT") {
            Some(v) => v
                .parse::<u32>()
                .ok()
                .filter(|n| *n > 0)
                .ok_or(ConfigError::InvalidNumber("MAX_SESSIONS_PER_ACCOUNT"))?,
            None => DEFAULT_MAX_SESSIONS_PER_ACCOUNT,
        };

        let database_url = get("DATABASE_URL");
        let catalog_store = match get("CATALOG_STORE") {
            Some(raw) => CatalogStoreKind::parse(&raw).ok_or(ConfigError::InvalidCatalogStore)?,
            None if database_url.is_some() => CatalogStoreKind::Postgres,
            None => CatalogStoreKind::Mongo,
        };
        if catalog_store == CatalogStoreKind::Postgres && database_url.is_none() {
            return Err(ConfigError::DatabaseUrlMissing);
        }

        let blob_read_write_token = get("BLOB_READ_WRITE_TOKEN");
        let blob_store_id = get("BLOB_STORE_ID");
        let blob_emulator_url = get("BLOB_EMULATOR_URL");
        let file_store = match get("FILE_STORE") {
            Some(raw) => FileStoreKind::parse(&raw).ok_or(ConfigError::InvalidFileStore)?,
            None if blob_emulator_url.is_some() => FileStoreKind::Local,
            None if blob_read_write_token.is_some() => FileStoreKind::Blob,
            None => FileStoreKind::Memory,
        };
        if file_store == FileStoreKind::Blob && blob_read_write_token.is_none() {
            return Err(ConfigError::BlobTokenMissing);
        }
        if file_store == FileStoreKind::Local && blob_emulator_url.is_none() {
            return Err(ConfigError::BlobEmulatorUrlMissing);
        }

        let app_url = get("APP_URL").unwrap_or_else(|| format!("http://localhost:{port}"));
        let app_origin = origin_of(&app_url).ok_or(ConfigError::InvalidAppUrl)?;

        let cors_allowed_origins = get("CORS_ALLOWED_ORIGINS")
            .map(|raw| raw.split(',').filter_map(origin_of).collect::<Vec<_>>())
            .unwrap_or_default();

        let verify_timeout_secs = match get("APPWRITE_VERIFY_TIMEOUT_SECS") {
            Some(v) => v
                .parse::<u64>()
                .ok()
                .filter(|n| *n > 0)
                .ok_or(ConfigError::InvalidNumber("APPWRITE_VERIFY_TIMEOUT_SECS"))?,
            None => DEFAULT_APPWRITE_VERIFY_TIMEOUT_SECS,
        };
        let appwrite = match (get("APPWRITE_ENDPOINT"), get("APPWRITE_PROJECT_ID")) {
            (Some(endpoint), Some(project_id)) => {
                let endpoint = endpoint.trim_end_matches('/').to_string();
                if endpoint.is_empty() {
                    None
                } else {
                    Some(AppwriteConfig {
                        endpoint,
                        project_id,
                        keepalive_api_key: get("APPWRITE_KEEPALIVE_API_KEY"),
                        verify_timeout_secs,
                    })
                }
            }
            _ => None,
        };

        let regente_email = get("REGENTE_EMAIL").map(|e| e.to_lowercase());
        let mut accounts = Vec::new();
        if let (Some(email), Some(pin)) = (get("REGENTE_EMAIL"), lookup("REGENTE_PIN").filter(|p| !p.trim().is_empty())) {
            accounts.push(Account { email, pin, role: Role::Conductor });
        }
        if let (Some(email), Some(pin)) = (get("CORALISTA_EMAIL"), lookup("CORALISTA_PIN").filter(|p| !p.trim().is_empty())) {
            accounts.push(Account { email, pin, role: Role::Chorister });
        }

        Ok(Self {
            port,
            mongodb_uri: get("MONGODB_URI").unwrap_or_else(|| "mongodb://127.0.0.1:27017/choirmember".into()),
            catalog_store,
            database_url,
            file_store,
            blob_read_write_token,
            blob_store_id,
            blob_emulator_url,
            cron_secret: get("CRON_SECRET"),
            appwrite,
            regente_email,
            app_url,
            app_origin,
            cors_allowed_origins,
            session_secret,
            accounts,
            max_sessions_per_account,
            default_coral_slug: get("DEFAULT_CORAL_SLUG").unwrap_or_else(|| "ipb-jardim-alvorada".into()),
            api_base_url: get("API_BASE_URL").unwrap_or_default(),
            static_dir: PathBuf::from(get("STATIC_DIR").unwrap_or_else(|| "dist".into())),
        })
    }

    /// `Secure` cookies and HSTS only make sense over https.
    pub fn is_https(&self) -> bool {
        self.app_url.trim().to_ascii_lowercase().starts_with("https://")
    }

    /// Origins accepted by the `Origin` guard.
    pub fn allowed_origins(&self) -> Vec<String> {
        let mut origins = vec![self.app_origin.clone()];
        origins.extend(self.cors_allowed_origins.iter().cloned());
        origins
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    const SECRET: &str = "0123456789abcdef0123456789abcdef";

    fn cfg(pairs: &[(&str, &str)]) -> Result<Config, ConfigError> {
        let map: HashMap<String, String> =
            pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect();
        Config::from_lookup(|name| map.get(name).cloned())
    }

    #[test]
    fn rejects_missing_secret() {
        assert_eq!(cfg(&[]).unwrap_err(), ConfigError::SessionSecretMissing);
    }

    #[test]
    fn rejects_short_secret_and_names_the_variable() {
        let err = cfg(&[("SESSION_SECRET", "short-secret")]).unwrap_err();
        assert_eq!(err, ConfigError::SessionSecretTooShort);
        assert!(err.to_string().contains("SESSION_SECRET"));
    }

    #[test]
    fn accepts_secret_with_exactly_32_chars() {
        assert!(cfg(&[("SESSION_SECRET", SECRET)]).is_ok());
    }

    #[test]
    fn rejects_postgres_without_database_url() {
        let err = cfg(&[("SESSION_SECRET", SECRET), ("CATALOG_STORE", "postgres")]).unwrap_err();
        assert_eq!(err, ConfigError::DatabaseUrlMissing);
    }

    #[test]
    fn rejects_local_file_store_without_emulator_url() {
        let err = cfg(&[("SESSION_SECRET", SECRET), ("FILE_STORE", "local")]).unwrap_err();
        assert_eq!(err, ConfigError::BlobEmulatorUrlMissing);
    }

    #[test]
    fn rejects_blob_file_store_without_token() {
        let err = cfg(&[("SESSION_SECRET", SECRET), ("FILE_STORE", "blob")]).unwrap_err();
        assert_eq!(err, ConfigError::BlobTokenMissing);
    }

    #[test]
    fn https_app_url_enables_secure() {
        let c = cfg(&[("SESSION_SECRET", SECRET), ("APP_URL", "https://coral.example/")]).unwrap();
        assert!(c.is_https());
        assert_eq!(c.app_origin, "https://coral.example");
        let c = cfg(&[("SESSION_SECRET", SECRET), ("APP_URL", "http://localhost:3001")]).unwrap();
        assert!(!c.is_https());
    }

    #[test]
    fn cors_is_empty_by_default() {
        let c = cfg(&[("SESSION_SECRET", SECRET)]).unwrap();
        assert!(c.cors_allowed_origins.is_empty());
        assert_eq!(c.allowed_origins(), vec![c.app_origin.clone()]);
    }

    #[test]
    fn cors_list_is_parsed_and_normalized() {
        let c = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("CORS_ALLOWED_ORIGINS", "https://app.example/, http://Other.example:9000 ,"),
        ])
        .unwrap();
        assert_eq!(c.cors_allowed_origins, vec!["https://app.example", "http://other.example:9000"]);
    }

    #[test]
    fn max_sessions_defaults_to_20() {
        let c = cfg(&[("SESSION_SECRET", SECRET)]).unwrap();
        assert_eq!(c.max_sessions_per_account, 20);
        let c = cfg(&[("SESSION_SECRET", SECRET), ("MAX_SESSIONS_PER_ACCOUNT", "3")]).unwrap();
        assert_eq!(c.max_sessions_per_account, 3);
    }

    #[test]
    fn accounts_need_email_and_pin() {
        let c = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("REGENTE_EMAIL", "r@x.y"),
            ("REGENTE_PIN", "123456"),
            ("CORALISTA_EMAIL", "c@x.y"),
        ])
        .unwrap();
        assert_eq!(c.accounts.len(), 1);
    }

    #[test]
    fn debug_does_not_leak_secrets() {
        let c = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("REGENTE_EMAIL", "r@x.y"),
            ("REGENTE_PIN", "999888"),
            ("DATABASE_URL", "postgres://user:supersecret@host/db"),
            ("CRON_SECRET", "cron-super-secret"),
            ("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1/"),
            ("APPWRITE_PROJECT_ID", "proj-123"),
            ("APPWRITE_KEEPALIVE_API_KEY", "appwrite-secret-key"),
        ])
        .unwrap();
        let text = format!("{c:?}");
        assert!(!text.contains(SECRET));
        assert!(!text.contains("999888"));
        assert!(!text.contains("supersecret"));
        assert!(!text.contains("cron-super-secret"));
        assert!(!text.contains("appwrite-secret-key"));
    }

    #[test]
    fn appwrite_requires_both_endpoint_and_project_id() {
        let none = cfg(&[("SESSION_SECRET", SECRET)]).unwrap();
        assert!(none.appwrite.is_none());

        let only_endpoint = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1"),
        ])
        .unwrap();
        assert!(only_endpoint.appwrite.is_none());

        let only_project = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("APPWRITE_PROJECT_ID", "proj-123"),
        ])
        .unwrap();
        assert!(only_project.appwrite.is_none());

        let both = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1///"),
            ("APPWRITE_PROJECT_ID", "proj-123"),
        ])
        .unwrap();
        let aw = both.appwrite.unwrap();
        assert_eq!(aw.endpoint, "https://cloud.appwrite.io/v1");
        assert_eq!(aw.project_id, "proj-123");
        assert!(aw.keepalive_api_key.is_none());
        assert_eq!(aw.verify_timeout_secs, 5);
    }

    #[test]
    fn appwrite_timeout_must_be_positive_integer() {
        assert_eq!(
            cfg(&[("SESSION_SECRET", SECRET), ("APPWRITE_VERIFY_TIMEOUT_SECS", "0")]).unwrap_err(),
            ConfigError::InvalidNumber("APPWRITE_VERIFY_TIMEOUT_SECS")
        );
        assert_eq!(
            cfg(&[("SESSION_SECRET", SECRET), ("APPWRITE_VERIFY_TIMEOUT_SECS", "abc")]).unwrap_err(),
            ConfigError::InvalidNumber("APPWRITE_VERIFY_TIMEOUT_SECS")
        );
        let ok = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1"),
            ("APPWRITE_PROJECT_ID", "proj-123"),
            ("APPWRITE_VERIFY_TIMEOUT_SECS", "8"),
        ])
        .unwrap();
        assert_eq!(ok.appwrite.unwrap().verify_timeout_secs, 8);
    }

    #[test]
    fn regente_email_is_parsed_without_pin() {
        let c = cfg(&[
            ("SESSION_SECRET", SECRET),
            ("REGENTE_EMAIL", " Regente@Example.COM "),
        ])
        .unwrap();
        assert_eq!(c.regente_email.as_deref(), Some("regente@example.com"));
        assert!(c.accounts.is_empty());
    }
}
