//! In-memory `MemberRepository` for unit/functional tests and `CATALOG_STORE=memory`.

use std::sync::Mutex;

use async_trait::async_trait;

use crate::application::catalog::ports::MemberRepository;
use crate::application::error::{RepoResult, RepositoryError};
use crate::domain::member::{normalize_member_email, Member};
use crate::domain::session::Role;

#[derive(Default)]
pub struct InMemoryMemberRepository {
    members: Mutex<Vec<Member>>,
}

fn sort_members(items: &mut [Member]) {
    items.sort_by(|a, b| {
        let rank = |r: Role| match r {
            Role::Conductor => 0,
            Role::Chorister => 1,
        };
        rank(a.role).cmp(&rank(b.role)).then_with(|| a.email.cmp(&b.email))
    });
}

#[async_trait]
impl MemberRepository for InMemoryMemberRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Member>> {
        let mut items: Vec<Member> = self
            .members
            .lock()
            .unwrap()
            .iter()
            .filter(|m| m.choir_id == choir_id)
            .cloned()
            .collect();
        sort_members(&mut items);
        Ok(items)
    }

    async fn find_by_email(&self, choir_id: &str, email: &str) -> RepoResult<Option<Member>> {
        let normalized = normalize_member_email(email);
        Ok(self
            .members
            .lock()
            .unwrap()
            .iter()
            .find(|m| m.choir_id == choir_id && m.email == normalized)
            .cloned())
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Member>> {
        Ok(self.members.lock().unwrap().iter().find(|m| m.id == id).cloned())
    }

    async fn create(&self, member: &Member) -> RepoResult<()> {
        let mut list = self.members.lock().unwrap();
        let email = normalize_member_email(&member.email);
        if list.iter().any(|m| m.choir_id == member.choir_id && m.email == email) {
            return Err(RepositoryError::new("duplicate key: member email already exists"));
        }
        let mut stored = member.clone();
        stored.email = email;
        list.push(stored);
        Ok(())
    }

    async fn update_role(&self, id: &str, role: Role, updated_at: &str) -> RepoResult<Option<Member>> {
        let mut list = self.members.lock().unwrap();
        if let Some(m) = list.iter_mut().find(|m| m.id == id) {
            m.role = role;
            m.updated_at = updated_at.to_string();
            return Ok(Some(m.clone()));
        }
        Ok(None)
    }

    async fn update_display_name(&self, id: &str, display_name: &str, updated_at: &str) -> RepoResult<()> {
        let mut list = self.members.lock().unwrap();
        if let Some(m) = list.iter_mut().find(|m| m.id == id) {
            m.display_name = Some(display_name.to_string());
            m.updated_at = updated_at.to_string();
        }
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        let mut list = self.members.lock().unwrap();
        let before = list.len();
        list.retain(|m| m.id != id);
        Ok(list.len() != before)
    }
}
