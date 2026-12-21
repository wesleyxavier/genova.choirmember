//! Member allowlist management use cases.

use std::sync::Arc;

use serde::Serialize;
use uuid::Uuid;

use super::catalog::ports::MemberRepository;
use super::clock::Clock;
use super::error::RepositoryError;
use super::file_service::iso_millis;
use crate::domain::member::{
    can_delete_member, can_demote_member, is_bootstrap_email, normalize_member_email,
    validate_member_email, Member, BOOTSTRAP_MEMBER_ID,
};
use crate::domain::session::Role;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemberView {
    pub id: String,
    pub email: String,
    pub role: String,
    pub display_name: Option<String>,
    pub is_bootstrap: bool,
    pub created_at: String,
    pub updated_at: String,
}

impl MemberView {
    fn from_member(m: Member, bootstrap_email: Option<&str>) -> Self {
        let is_bootstrap = is_bootstrap_email(&m.email, bootstrap_email);
        let role = if is_bootstrap { Role::Conductor } else { m.role };
        Self {
            id: m.id,
            email: m.email,
            role: role.as_str().to_string(),
            display_name: m.display_name,
            is_bootstrap,
            created_at: m.created_at,
            updated_at: m.updated_at,
        }
    }
}

#[derive(Debug)]
pub enum MemberError {
    InvalidEmail(&'static str),
    InvalidRole,
    EmailExists,
    NotFound,
    LastConductor(&'static str),
    Repository(RepositoryError),
}

impl From<RepositoryError> for MemberError {
    fn from(value: RepositoryError) -> Self {
        MemberError::Repository(value)
    }
}

pub struct MemberService {
    repo: Arc<dyn MemberRepository>,
    clock: Arc<dyn Clock>,
    bootstrap_email: Option<String>,
}

impl MemberService {
    pub fn new(
        repo: Arc<dyn MemberRepository>,
        clock: Arc<dyn Clock>,
        bootstrap_email: Option<String>,
    ) -> Self {
        Self {
            repo,
            clock,
            bootstrap_email: bootstrap_email
                .map(|e| normalize_member_email(&e))
                .filter(|e| !e.is_empty()),
        }
    }

    pub async fn list(&self, choir_id: &str) -> Result<Vec<MemberView>, MemberError> {
        let persisted = self.repo.list_by_choir(choir_id).await?;
        let boot = self.bootstrap_email.as_deref();
        let mut views: Vec<MemberView> = persisted
            .into_iter()
            .map(|m| MemberView::from_member(m, boot))
            .collect();

        if let Some(bootstrap) = boot {
            if !views.iter().any(|v| is_bootstrap_email(&v.email, Some(bootstrap))) {
                views.push(MemberView {
                    id: BOOTSTRAP_MEMBER_ID.to_string(),
                    email: bootstrap.to_string(),
                    role: Role::Conductor.as_str().to_string(),
                    display_name: None,
                    is_bootstrap: true,
                    created_at: String::new(),
                    updated_at: String::new(),
                });
            }
        }

        views.sort_by(|a, b| {
            let rank = |r: &str| if r == "conductor" { 0 } else { 1 };
            rank(&a.role).cmp(&rank(&b.role)).then_with(|| a.email.cmp(&b.email))
        });
        Ok(views)
    }

    pub async fn create(
        &self,
        choir_id: &str,
        raw_email: &str,
        raw_role: &str,
    ) -> Result<MemberView, MemberError> {
        let email = validate_member_email(raw_email).map_err(MemberError::InvalidEmail)?;
        let role = Role::parse(raw_role).ok_or(MemberError::InvalidRole)?;

        if self.repo.find_by_email(choir_id, &email).await?.is_some() {
            return Err(MemberError::EmailExists);
        }

        let now_iso = iso_millis(self.clock.now());
        let member = Member {
            id: Uuid::new_v4().to_string(),
            choir_id: choir_id.to_string(),
            email,
            role,
            display_name: None,
            created_at: now_iso.clone(),
            updated_at: now_iso,
        };
        if let Err(err) = self.repo.create(&member).await {
            let msg = err.to_string();
            if msg.contains("duplicate key") || msg.contains("E11000") || msg.contains("unique constraint") {
                return Err(MemberError::EmailExists);
            }
            return Err(MemberError::Repository(err));
        }

        Ok(MemberView::from_member(member, self.bootstrap_email.as_deref()))
    }

    pub async fn update_role(
        &self,
        choir_id: &str,
        id: &str,
        raw_role: &str,
    ) -> Result<MemberView, MemberError> {
        let new_role = Role::parse(raw_role).ok_or(MemberError::InvalidRole)?;
        if id == BOOTSTRAP_MEMBER_ID {
            if new_role != Role::Conductor {
                return Err(MemberError::LastConductor("Cannot demote the last conductor"));
            }
            return Err(MemberError::NotFound);
        }

        let target = self
            .repo
            .find_by_id(id)
            .await?
            .filter(|m| m.choir_id == choir_id)
            .ok_or(MemberError::NotFound)?;

        let all = self.repo.list_by_choir(choir_id).await?;
        if !can_demote_member(&all, &target, new_role, self.bootstrap_email.as_deref()) {
            return Err(MemberError::LastConductor("Cannot demote the last conductor"));
        }

        let now_iso = iso_millis(self.clock.now());
        let updated = self
            .repo
            .update_role(id, new_role, &now_iso)
            .await?
            .ok_or(MemberError::NotFound)?;
        Ok(MemberView::from_member(updated, self.bootstrap_email.as_deref()))
    }

    pub async fn delete(&self, choir_id: &str, id: &str) -> Result<(), MemberError> {
        if id == BOOTSTRAP_MEMBER_ID {
            return Err(MemberError::LastConductor("Cannot remove the last conductor"));
        }

        let target = self
            .repo
            .find_by_id(id)
            .await?
            .filter(|m| m.choir_id == choir_id)
            .ok_or(MemberError::NotFound)?;

        let all = self.repo.list_by_choir(choir_id).await?;
        if !can_delete_member(&all, &target, self.bootstrap_email.as_deref()) {
            return Err(MemberError::LastConductor("Cannot remove the last conductor"));
        }

        self.repo.delete(id).await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::infrastructure::memory_members::InMemoryMemberRepository;
    use time::macros::datetime;

    fn make_service(bootstrap: Option<&str>) -> MemberService {
        MemberService::new(
            Arc::new(InMemoryMemberRepository::default()),
            Arc::new(FakeClock::new(datetime!(2026-12-21 12:00:00 UTC))),
            bootstrap.map(str::to_string),
        )
    }

    #[tokio::test]
    async fn crud_normalizes_and_prevents_duplicates() {
        let svc = make_service(None);
        let created = svc.create("default", "  Maria.Silva@Gmail.COM ", "chorister").await.unwrap();
        assert_eq!(created.email, "maria.silva@gmail.com");
        assert_eq!(created.role, "chorister");
        assert!(!created.is_bootstrap);

        let dup = svc.create("default", "maria.silva@gmail.com", "conductor").await;
        assert!(matches!(dup, Err(MemberError::EmailExists)));

        assert!(matches!(svc.create("default", "invalid", "chorister").await, Err(MemberError::InvalidEmail(_))));
        assert!(matches!(svc.create("default", "a@b.com", "admin").await, Err(MemberError::InvalidRole)));

        let list = svc.list("default").await.unwrap();
        assert_eq!(list.len(), 1);
    }

    #[tokio::test]
    async fn protects_last_conductor_and_bootstrap_row() {
        let svc = make_service(None);
        let only = svc.create("default", "only@coral.org", "conductor").await.unwrap();
        assert!(matches!(svc.update_role("default", &only.id, "chorister").await, Err(MemberError::LastConductor(_))));
        assert!(matches!(svc.delete("default", &only.id).await, Err(MemberError::LastConductor(_))));

        let second = svc.create("default", "second@coral.org", "conductor").await.unwrap();
        let demoted = svc.update_role("default", &second.id, "chorister").await.unwrap();
        assert_eq!(demoted.role, "chorister");
        svc.delete("default", &second.id).await.unwrap();

        // With bootstrap configured, virtual row appears and is protected.
        let with_boot = make_service(Some("boot@coral.org"));
        let list = with_boot.list("default").await.unwrap();
        assert_eq!(list.len(), 1);
        assert!(list[0].is_bootstrap);
        assert_eq!(list[0].id, BOOTSTRAP_MEMBER_ID);
        assert!(matches!(
            with_boot.update_role("default", BOOTSTRAP_MEMBER_ID, "chorister").await,
            Err(MemberError::LastConductor(_))
        ));
        assert!(matches!(
            with_boot.delete("default", BOOTSTRAP_MEMBER_ID).await,
            Err(MemberError::LastConductor(_))
        ));
    }
}
