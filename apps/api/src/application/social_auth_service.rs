//! Social login use case: builds Google OAuth URLs, exchanges the authorization
//! code with PKCE, checks member allowlist (or `REGENTE_EMAIL` bootstrap),
//! updates display name best-effort and issues a first-party `coral_session`.

use std::sync::Arc;

use super::auth_service::LoginSuccess;
use super::catalog::ports::MemberRepository;
use super::clock::Clock;
use super::error::RepositoryError;
use super::file_service::iso_millis;
use super::ports::{GoogleOAuthProvider, SocialVerifyError};
use super::session_service::{NewSession, SessionService};
use crate::domain::member::{is_bootstrap_email, normalize_member_email};
use crate::domain::session::{ClientMode, Role};

#[derive(Debug)]
pub enum SocialLoginError {
    InvalidCode,
    ProviderUnavailable,
    EmailNotVerified,
    NotAllowed { email: String },
    Repository(RepositoryError),
}

impl From<RepositoryError> for SocialLoginError {
    fn from(value: RepositoryError) -> Self {
        SocialLoginError::Repository(value)
    }
}

pub struct SocialAuthService {
    oauth: Arc<dyn GoogleOAuthProvider>,
    members: Arc<dyn MemberRepository>,
    sessions: Arc<SessionService>,
    clock: Arc<dyn Clock>,
    choir_id: String,
    bootstrap_email: Option<String>,
}

impl SocialAuthService {
    pub fn new(
        oauth: Arc<dyn GoogleOAuthProvider>,
        members: Arc<dyn MemberRepository>,
        sessions: Arc<SessionService>,
        clock: Arc<dyn Clock>,
        choir_id: String,
        bootstrap_email: Option<String>,
    ) -> Self {
        Self {
            oauth,
            members,
            sessions,
            clock,
            choir_id,
            bootstrap_email: bootstrap_email
                .map(|e| normalize_member_email(&e))
                .filter(|e| !e.is_empty()),
        }
    }

    pub fn start_login(&self, redirect_uri: &str, state: &str, code_challenge: &str) -> String {
        self.oauth.authorization_url(redirect_uri, state, code_challenge)
    }

    pub async fn complete_login(
        &self,
        code: &str,
        code_verifier: &str,
        redirect_uri: &str,
        client_mode: ClientMode,
        device_id: String,
    ) -> Result<LoginSuccess, SocialLoginError> {
        let identity = self
            .oauth
            .exchange_code(code, code_verifier, redirect_uri)
            .await
            .map_err(|err| match err {
                SocialVerifyError::InvalidCode => SocialLoginError::InvalidCode,
                SocialVerifyError::ProviderUnavailable => SocialLoginError::ProviderUnavailable,
            })?;

        if !identity.email_verified {
            return Err(SocialLoginError::EmailNotVerified);
        }

        let email = normalize_member_email(&identity.email);
        let member = self.members.find_by_email(&self.choir_id, &email).await?;
        let is_bootstrap = is_bootstrap_email(&email, self.bootstrap_email.as_deref());

        let role = if is_bootstrap {
            Role::Conductor
        } else if let Some(ref found) = member {
            found.role
        } else {
            return Err(SocialLoginError::NotAllowed { email });
        };

        if let (Some(found), Some(display_name)) = (member.as_ref(), identity.display_name.as_deref()) {
            let trimmed = display_name.trim();
            if !trimmed.is_empty() && found.display_name.as_deref() != Some(trimmed) {
                let now_iso = iso_millis(self.clock.now());
                if let Err(err) = self.members.update_display_name(&found.id, trimmed, &now_iso).await {
                    tracing::warn!(cause = %err, "best-effort member display_name update failed");
                }
            }
        }

        let (session_id, session) = self
            .sessions
            .create(NewSession {
                role,
                email,
                client_mode,
                device_id,
            })
            .await?;

        Ok(LoginSuccess { session_id, session })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::application::ports::{SessionIdHasher, SocialIdentity};
    use crate::domain::member::Member;
    use crate::infrastructure::memory::InMemorySessionRepository;
    use crate::infrastructure::memory_members::InMemoryMemberRepository;
    use async_trait::async_trait;
    use time::macros::datetime;

    struct StaticHasher;
    impl SessionIdHasher for StaticHasher {
        fn hash(&self, session_id: &str) -> String {
            format!("hash:{session_id}")
        }
    }

    struct FakeOAuth(Result<SocialIdentity, SocialVerifyError>);

    #[async_trait]
    impl GoogleOAuthProvider for FakeOAuth {
        fn authorization_url(&self, redirect_uri: &str, state: &str, code_challenge: &str) -> String {
            format!("https://accounts.google.com/o/oauth2/v2/auth?redirect_uri={redirect_uri}&state={state}&code_challenge={code_challenge}")
        }
        async fn exchange_code(
            &self,
            _code: &str,
            _code_verifier: &str,
            _redirect_uri: &str,
        ) -> Result<SocialIdentity, SocialVerifyError> {
            self.0.clone()
        }
    }

    fn make_service(
        oauth: Result<SocialIdentity, SocialVerifyError>,
        members: Arc<InMemoryMemberRepository>,
        bootstrap: Option<&str>,
    ) -> SocialAuthService {
        let clock = Arc::new(FakeClock::new(datetime!(2026-12-21 12:00:00 UTC)));
        let sessions = Arc::new(SessionService::new(
            Arc::new(InMemorySessionRepository::default()),
            clock.clone(),
            Arc::new(StaticHasher),
            20,
        ));
        SocialAuthService::new(
            Arc::new(FakeOAuth(oauth)),
            members,
            sessions,
            clock,
            "default".into(),
            bootstrap.map(str::to_string),
        )
    }

    fn device_id() -> String {
        "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e".into()
    }

    #[tokio::test]
    async fn allows_listed_chorister_and_updates_display_name() {
        let members = Arc::new(InMemoryMemberRepository::default());
        members
            .create(&Member {
                id: "m1".into(),
                choir_id: "default".into(),
                email: "maria@gmail.com".into(),
                role: Role::Chorister,
                display_name: None,
                created_at: "2026-12-20T00:00:00.000Z".into(),
                updated_at: "2026-12-20T00:00:00.000Z".into(),
            })
            .await
            .unwrap();

        let service = make_service(
            Ok(SocialIdentity {
                email: "  Maria@Gmail.COM ".into(),
                email_verified: true,
                display_name: Some("Maria Silva".into()),
            }),
            members.clone(),
            None,
        );

        let url = service.start_login("http://localhost/cb", "st-1", "ch-1");
        assert!(url.contains("state=st-1"));
        assert!(url.contains("code_challenge=ch-1"));

        let res = service
            .complete_login("auth-code", "verifier", "http://localhost/cb", ClientMode::Web, device_id())
            .await
            .unwrap();
        assert_eq!(res.session.role, Role::Chorister);
        assert_eq!(res.session.email, "maria@gmail.com");

        let updated = members.find_by_id("m1").await.unwrap().unwrap();
        assert_eq!(updated.display_name.as_deref(), Some("Maria Silva"));
    }

    #[tokio::test]
    async fn allows_bootstrap_email_without_persisted_row() {
        let members = Arc::new(InMemoryMemberRepository::default());
        let service = make_service(
            Ok(SocialIdentity {
                email: "REGENTE@Coral.ORG".into(),
                email_verified: true,
                display_name: Some("Maestro".into()),
            }),
            members,
            Some("regente@coral.org"),
        );

        let res = service
            .complete_login("auth-code", "verifier", "http://localhost/cb", ClientMode::Web, device_id())
            .await
            .unwrap();
        assert_eq!(res.session.role, Role::Conductor);
        assert_eq!(res.session.mode, Role::Conductor);
        assert_eq!(res.session.email, "regente@coral.org");
    }

    #[tokio::test]
    async fn rejects_uninvited_unverified_invalid_and_unavailable() {
        let members = Arc::new(InMemoryMemberRepository::default());

        let uninvited = make_service(
            Ok(SocialIdentity {
                email: "Visitante@Gmail.com".into(),
                email_verified: true,
                display_name: None,
            }),
            members.clone(),
            Some("regente@coral.org"),
        );
        match uninvited
            .complete_login("auth-code", "verifier", "http://localhost/cb", ClientMode::Web, device_id())
            .await
        {
            Err(SocialLoginError::NotAllowed { email }) => assert_eq!(email, "visitante@gmail.com"),
            other => panic!("unexpected {other:?}"),
        }

        let unverified = make_service(
            Ok(SocialIdentity {
                email: "regente@coral.org".into(),
                email_verified: false,
                display_name: None,
            }),
            members.clone(),
            Some("regente@coral.org"),
        );
        assert!(matches!(
            unverified
                .complete_login("auth-code", "verifier", "http://localhost/cb", ClientMode::Web, device_id())
                .await,
            Err(SocialLoginError::EmailNotVerified)
        ));

        let invalid = make_service(Err(SocialVerifyError::InvalidCode), members.clone(), None);
        assert!(matches!(
            invalid
                .complete_login("auth-code", "verifier", "http://localhost/cb", ClientMode::Web, device_id())
                .await,
            Err(SocialLoginError::InvalidCode)
        ));

        let unavailable = make_service(Err(SocialVerifyError::ProviderUnavailable), members, None);
        assert!(matches!(
            unavailable
                .complete_login("auth-code", "verifier", "http://localhost/cb", ClientMode::Web, device_id())
                .await,
            Err(SocialLoginError::ProviderUnavailable)
        ));
    }
}
