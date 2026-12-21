//! `SongFileCatalog` on the `songs` and `presentations` collections.
//! It reads and writes raw documents so it keeps every legacy field.

use async_trait::async_trait;
use futures_util::TryStreamExt;
use mongodb::bson::{doc, Bson, Document};
use mongodb::options::ReturnDocument;
use mongodb::{Collection, Database};
use serde_json::Value;

use super::map_err;
use crate::application::error::RepoResult;
use crate::application::file_store::{
    AttachResult, NewSongFile, PendingUpload, SongFileCatalog, SongFileRef,
};
use crate::domain::files::{PresentationAccessView, ReplaceMode, SongAccessView};

const SONGS_COLLECTION: &str = "songs";
const PRESENTATIONS_COLLECTION: &str = "presentations";

pub struct MongoSongFileCatalog {
    songs: Collection<Document>,
    presentations: Collection<Document>,
}

impl MongoSongFileCatalog {
    pub fn new(db: &Database) -> Self {
        Self { songs: db.collection(SONGS_COLLECTION), presentations: db.collection(PRESENTATIONS_COLLECTION) }
    }
}

/// Document to plain JSON without `_id`.
fn to_json(mut document: Document) -> Value {
    document.remove("_id");
    Bson::Document(document).into_relaxed_extjson()
}

fn file_document(file: &NewSongFile) -> Document {
    let mut document = doc! {
        "id": &file.id,
        "songId": &file.song_id,
        "type": &file.kind,
        "label": &file.label,
        "fileName": &file.file_name,
        "storageKey": &file.storage_key,
        "mimeType": &file.mime_type,
        "sizeBytes": file.size_bytes as i64,
        "active": true,
        "uploadedAt": &file.uploaded_at,
    };
    if let Some(voice_id) = &file.voice_id {
        document.insert("voiceId", voice_id.as_str());
    }
    if let Some(duration) = file.duration_sec {
        document.insert("durationSec", duration);
    }
    document
}

/// Update pipeline of the legacy `attachFile`: one document update, so
/// concurrent uploads to the same song cannot overwrite each other.
fn attach_pipeline(file: &NewSongFile, mode: ReplaceMode, now_iso: &str) -> Vec<Document> {
    let current = doc! { "$ifNull": ["$files", []] };
    let same_slot = doc! { "$and": [
        { "$eq": ["$$f.type", { "$literal": &file.kind }] },
        { "$eq": ["$$f.label", { "$literal": &file.label }] },
    ] };
    let replaced = match mode {
        ReplaceMode::Slot => same_slot,
        ReplaceMode::SameName => doc! { "$and": [
            same_slot,
            { "$eq": ["$$f.fileName", { "$literal": &file.file_name }] },
        ] },
    };
    let previous_versions = doc! { "$map": {
        "input": { "$filter": { "input": current.clone(), "as": "f", "cond": replaced.clone() } },
        "as": "f",
        "in": { "$ifNull": ["$$f.version", 1] },
    } };
    vec![doc! { "$set": {
        "files": { "$concatArrays": [
            { "$map": {
                "input": current,
                "as": "f",
                "in": { "$cond": [
                    replaced,
                    { "$mergeObjects": ["$$f", { "active": false }] },
                    "$$f",
                ] },
            } },
            [ { "$mergeObjects": [
                { "$literal": file_document(file) },
                { "version": { "$add": [ { "$ifNull": [ { "$max": previous_versions }, 0 ] }, 1 ] } },
            ] } ],
        ] },
        "updatedAt": now_iso,
    } }]
}

#[async_trait]
impl SongFileCatalog for MongoSongFileCatalog {
    async fn find_song_by_active_file_key(&self, key: &str) -> RepoResult<Option<SongAccessView>> {
        let found = self
            .songs
            .find_one(doc! { "files": { "$elemMatch": { "storageKey": key, "active": true } } })
            .await
            .map_err(map_err)?;
        Ok(found.and_then(|document| SongAccessView::from_json(&to_json(document))))
    }

    async fn find_song_by_id(&self, song_id: &str) -> RepoResult<Option<SongAccessView>> {
        let found = self.songs.find_one(doc! { "id": song_id }).await.map_err(map_err)?;
        Ok(found.and_then(|document| SongAccessView::from_json(&to_json(document))))
    }

    async fn list_presentations(&self, choir_id: &str) -> RepoResult<Vec<PresentationAccessView>> {
        let documents: Vec<Document> =
            self.presentations.find(doc! { "choirId": choir_id }).await.map_err(map_err)?.try_collect().await.map_err(map_err)?;
        Ok(documents.into_iter().filter_map(|d| PresentationAccessView::from_json(&to_json(d))).collect())
    }

    async fn attach_file(
        &self,
        song_id: &str,
        file: &NewSongFile,
        mode: ReplaceMode,
        now_iso: &str,
    ) -> RepoResult<Option<AttachResult>> {
        let updated = self
            .songs
            .find_one_and_update(
                doc! {
                    "id": song_id,
                    "files.id": { "$ne": &file.id },
                    "$or": [ { "deleteAt": Bson::Null }, { "deleteAt": { "$exists": false } } ],
                },
                attach_pipeline(file, mode, now_iso),
            )
            .return_document(ReturnDocument::After)
            .await
            .map_err(map_err)?;
        if let Some(document) = updated {
            return Ok(Some(AttachResult { song: to_json(document), attached: true }));
        }
        let existing = self
            .songs
            .find_one(doc! { "id": song_id, "files.id": &file.id })
            .await
            .map_err(map_err)?;
        Ok(existing.map(|document| AttachResult { song: to_json(document), attached: false }))
    }

    async fn find_song_file(&self, song_id: &str, file_id: &str) -> RepoResult<Option<SongFileRef>> {
        let found = self
            .songs
            .find_one(doc! { "id": song_id, "files.id": file_id })
            .await
            .map_err(map_err)?;
        let Some(document) = found else { return Ok(None) };
        let value = to_json(document);
        Ok(value["files"]
            .as_array()
            .and_then(|files| files.iter().find(|f| f["id"] == file_id))
            .map(|f| SongFileRef {
                id: file_id.to_string(),
                song_id: song_id.to_string(),
                storage_key: f["storageKey"].as_str().unwrap_or("").to_string(),
            }))
    }

    async fn detach_file(&self, song_id: &str, file_id: &str, now_iso: &str) -> RepoResult<Option<Value>> {
        let updated = self
            .songs
            .find_one_and_update(
                doc! { "id": song_id, "files.id": file_id },
                doc! { "$pull": { "files": { "id": file_id } }, "$set": { "updatedAt": now_iso } },
            )
            .return_document(ReturnDocument::After)
            .await
            .map_err(map_err)?;
        Ok(updated.map(to_json))
    }

    async fn create_pending_upload(&self, _upload: &PendingUpload) -> RepoResult<()> {
        Ok(())
    }

    async fn find_pending_upload(&self, _key: &str) -> RepoResult<Option<PendingUpload>> {
        Ok(None)
    }

    async fn delete_pending_upload(&self, _key: &str) -> RepoResult<()> {
        Ok(())
    }

    async fn list_expired_pending_uploads(&self, _cutoff_iso: &str) -> RepoResult<Vec<PendingUpload>> {
        Ok(Vec::new())
    }
}
