use std::sync::Arc;

use super::ports::NoticeRepository;
use super::{DataError, DataResult};
use crate::application::clock::Clock;
use crate::domain::catalog::dates::iso_millis;
use crate::domain::catalog::notice::{validate_text, visible_to, Notice};
use crate::domain::catalog::{client_id, resolve_choir_id};

#[derive(Debug, Clone, Default)]
pub struct NoticeInput {
    pub id: Option<String>,
    pub choir_id: Option<String>,
    pub text: Option<String>,
    pub active: Option<bool>,
}

pub struct NoticeService {
    notices: Arc<dyn NoticeRepository>,
    clock: Arc<dyn Clock>,
}

impl NoticeService {
    pub fn new(notices: Arc<dyn NoticeRepository>, clock: Arc<dyn Clock>) -> Self {
        Self { notices, clock }
    }

    pub async fn list(&self, choir_id: &str, conductor_view: bool) -> DataResult<Vec<Notice>> {
        Ok(visible_to(self.notices.list_by_choir(choir_id).await?, conductor_view))
    }

    /// Updates the notice when `id` exists, otherwise creates a new one with a
    /// server generated id. Returns the notice and `true` when it was created.
    pub async fn save(&self, input: NoticeInput) -> DataResult<(Notice, bool)> {
        let now = iso_millis(self.clock.now());

        if let Some(id) = client_id(input.id.clone()) {
            if let Some(existing) = self.notices.find_by_id(&id).await? {
                let text = input.text.unwrap_or_else(|| existing.text.clone());
                let text = validate_text(&text).map_err(|e| DataError::validation(e.message()))?;
                let updated = Notice {
                    text,
                    active: input.active.unwrap_or(existing.active),
                    updated_at: now,
                    ..existing
                };
                self.notices.save(&updated).await?;
                return Ok((updated, false));
            }
        }

        let text = validate_text(&input.text.unwrap_or_default()).map_err(|e| DataError::validation(e.message()))?;
        let notice = Notice {
            id: uuid::Uuid::new_v4().to_string(),
            choir_id: resolve_choir_id(input.choir_id.as_deref()),
            text,
            active: input.active.unwrap_or(true),
            created_at: now.clone(),
            updated_at: now,
        };
        self.notices.save(&notice).await?;
        Ok((notice, true))
    }

    /// Idempotent: `false` when the notice did not exist.
    pub async fn delete(&self, id: &str) -> DataResult<bool> {
        Ok(self.notices.delete(id).await?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::infrastructure::memory_catalog::InMemoryNoticeRepository;
    use time::{Duration, OffsetDateTime};

    fn service() -> (NoticeService, FakeClock) {
        let clock = FakeClock::new(OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap());
        let svc = NoticeService::new(Arc::new(InMemoryNoticeRepository::default()), Arc::new(clock.clone()));
        (svc, clock)
    }

    fn input(text: &str) -> NoticeInput {
        NoticeInput { text: Some(text.into()), ..Default::default() }
    }

    #[tokio::test]
    async fn creates_with_a_generated_id_and_trimmed_text() {
        let (svc, _) = service();
        let (notice, created) = svc.save(input("  Rehearsal at 19h  ")).await.unwrap();
        assert!(created);
        assert_eq!(notice.text, "Rehearsal at 19h");
        assert!(notice.active);
        assert_eq!(notice.choir_id, "default");
        assert_eq!(notice.created_at, "2027-01-15T08:00:00.000Z");
        assert_eq!(notice.id.len(), 36);
    }

    #[tokio::test]
    async fn unknown_client_id_is_ignored_on_creation() {
        let (svc, _) = service();
        let (notice, created) = svc
            .save(NoticeInput { id: Some("mine".into()), text: Some("x".into()), ..Default::default() })
            .await
            .unwrap();
        assert!(created);
        assert_ne!(notice.id, "mine");
    }

    #[tokio::test]
    async fn existing_id_updates_text_and_active_only() {
        let (svc, clock) = service();
        let (first, _) = svc.save(input("one")).await.unwrap();
        clock.advance(Duration::minutes(5));
        let (second, created) = svc
            .save(NoticeInput { id: Some(first.id.clone()), active: Some(false), choir_id: Some("other".into()), ..Default::default() })
            .await
            .unwrap();
        assert!(!created);
        assert_eq!(second.text, "one");
        assert!(!second.active);
        assert_eq!(second.choir_id, "default", "choir cannot be moved by an update");
        assert_eq!(second.created_at, first.created_at);
        assert_ne!(second.updated_at, first.updated_at);
    }

    #[tokio::test]
    async fn validation_messages_match_the_legacy_api() {
        let (svc, _) = service();
        let err = svc.save(input("   ")).await.unwrap_err();
        assert!(matches!(err, DataError::Validation(m) if m == "Notice text is required"));
        let err = svc.save(input(&"a".repeat(201))).await.unwrap_err();
        assert!(matches!(err, DataError::Validation(m) if m == "Notice text must be at most 200 characters"));
        let err = svc.save(NoticeInput::default()).await.unwrap_err();
        assert!(matches!(err, DataError::Validation(m) if m == "Notice text is required"));
    }

    #[tokio::test]
    async fn chorister_list_hides_inactive_notices_and_order_is_newest_first() {
        let (svc, clock) = service();
        svc.save(input("old")).await.unwrap();
        clock.advance(Duration::minutes(1));
        svc.save(NoticeInput { text: Some("hidden".into()), active: Some(false), ..Default::default() })
            .await
            .unwrap();
        clock.advance(Duration::minutes(1));
        svc.save(input("new")).await.unwrap();
        let conductor = svc.list("default", true).await.unwrap();
        assert_eq!(conductor.iter().map(|n| n.text.as_str()).collect::<Vec<_>>(), ["new", "hidden", "old"]);
        let chorister = svc.list("default", false).await.unwrap();
        assert_eq!(chorister.iter().map(|n| n.text.as_str()).collect::<Vec<_>>(), ["new", "old"]);
    }

    #[tokio::test]
    async fn delete_is_idempotent() {
        let (svc, _) = service();
        let (n, _) = svc.save(input("x")).await.unwrap();
        assert!(svc.delete(&n.id).await.unwrap());
        assert!(!svc.delete(&n.id).await.unwrap());
    }
}
