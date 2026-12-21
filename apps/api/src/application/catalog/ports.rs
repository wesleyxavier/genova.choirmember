//! Traits implemented by `infrastructure` for the catalog.

use async_trait::async_trait;

use crate::application::error::RepoResult;
use crate::domain::catalog::choir::Choir;
use crate::domain::catalog::notice::Notice;
use crate::domain::catalog::presentation::Presentation;
use crate::domain::catalog::song::Song;
use crate::domain::member::Member;
use crate::domain::session::Role;

/// The business key of every collection is the `id` string field, never `_id`.
#[async_trait]
pub trait ChoirRepository: Send + Sync {
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Choir>>;
    /// Upsert by `id`. Writes `choirId` equal to `id` too.
    async fn save(&self, choir: &Choir) -> RepoResult<()>;
}

#[async_trait]
pub trait NoticeRepository: Send + Sync {
    /// Newest `createdAt` first.
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Notice>>;
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Notice>>;
    /// Upsert by `id`.
    async fn save(&self, notice: &Notice) -> RepoResult<()>;
    /// `true` when a document was removed.
    async fn delete(&self, id: &str) -> RepoResult<bool>;
}

#[async_trait]
pub trait PresentationRepository: Send + Sync {
    /// `order` ascending. Documents come back normalized (`dates` and `date` filled).
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Presentation>>;
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Presentation>>;
    /// Upsert by `id`.
    async fn save(&self, presentation: &Presentation) -> RepoResult<()>;
    async fn delete(&self, id: &str) -> RepoResult<bool>;
}

#[async_trait]
pub trait SongRepository: Send + Sync {
    /// Every song of the choir, trashed ones included, newest `createdAt` first.
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Song>>;
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Song>>;
    async fn find_by_ids(&self, ids: &[String]) -> RepoResult<Vec<Song>>;
    /// Another song (id different from `except_id`, not trashed) of the choir has this normalized title.
    async fn title_taken(&self, choir_id: &str, title_norm: &str, except_id: &str) -> RepoResult<bool>;
    /// Upsert by `id` with every field, `files` included. Used on creation.
    async fn save(&self, song: &Song) -> RepoResult<()>;
    /// Upsert by `id` with every field except `files`: only the upload route writes files.
    async fn save_metadata(&self, song: &Song) -> RepoResult<()>;
    /// Sets `deleteAt` and `updatedAt`. `false` when the song does not exist.
    async fn mark_deleted(&self, id: &str, delete_at: &str, updated_at: &str) -> RepoResult<bool>;
    /// Removes `deleteAt` and sets `updatedAt`. `false` when the song does not exist.
    async fn clear_deleted(&self, id: &str, updated_at: &str) -> RepoResult<bool>;
    async fn delete_permanently(&self, id: &str) -> RepoResult<()>;
    /// Trashed songs with `deleteAt <= now_iso` (string comparison of ISO dates).
    async fn list_expired_trash(&self, choir_id: Option<&str>, now_iso: &str) -> RepoResult<Vec<Song>>;
    /// Some file of a song of the choir uses one of the voices.
    async fn voices_in_use(&self, choir_id: &str, voice_ids: &[String]) -> RepoResult<bool>;
}

/// Operations on the stored files that the catalog needs.
#[async_trait]
pub trait StoredFiles: Send + Sync {
    /// Deletes the file and its chunks. An invalid or unknown key is ignored.
    async fn delete(&self, key: &str) -> RepoResult<()>;
    /// Sum of the stored file sizes, in bytes.
    async fn total_bytes(&self) -> RepoResult<u64>;
}

/// Allowlist persistence for individual social login members.
#[async_trait]
pub trait MemberRepository: Send + Sync {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Member>>;
    async fn find_by_email(&self, choir_id: &str, email: &str) -> RepoResult<Option<Member>>;
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Member>>;
    async fn create(&self, member: &Member) -> RepoResult<()>;
    async fn update_role(&self, id: &str, role: Role, updated_at: &str) -> RepoResult<Option<Member>>;
    async fn update_display_name(&self, id: &str, display_name: &str, updated_at: &str) -> RepoResult<()>;
    async fn delete(&self, id: &str) -> RepoResult<bool>;
}
