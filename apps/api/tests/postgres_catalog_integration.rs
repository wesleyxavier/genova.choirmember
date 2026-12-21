//! Integration tests for the PostgreSQL catalog, `SongFileCatalog`, `pending_uploads`
//! and `cron_runs` adapters using Testcontainers (`postgres:17-alpine`).

use api::application::catalog::ports::{
    ChoirRepository, NoticeRepository, PresentationRepository, SongRepository, StoredFiles,
};
use api::application::file_store::{NewSongFile, PendingUpload, SongFileCatalog};
use api::application::maintenance_service::{CronRunRepository, DEFAULT_JOB_NAME};
use api::domain::catalog::choir::Choir;
use api::domain::catalog::notice::Notice;
use api::domain::catalog::presentation::{Presentation, PresentationSongRef};
use api::domain::catalog::song::Song;
use api::domain::files::ReplaceMode;
use api::infrastructure::memory_files::InMemoryFileStore;
use api::infrastructure::postgres::{
    connect, run_migrations, PgChoirRepository, PgCronRunRepository, PgNoticeRepository,
    PgPresentationRepository, PgSongFileCatalog, PgSongRepository, PgStoredFiles,
};
use serde_json::{json, Number};
use std::sync::Arc;
use testcontainers::runners::AsyncRunner;
use testcontainers::ImageExt;
use testcontainers_modules::postgres::Postgres;

#[tokio::test]
async fn postgres_migrations_catalog_files_and_cron_runs_work_end_to_end() {
    let container = Postgres::default()
        .with_tag("17-alpine")
        .start()
        .await
        .expect("start postgres container");
    let host_port = container.get_host_port_ipv4(5432).await.expect("pg port");
    let url = format!("postgres://postgres:postgres@127.0.0.1:{host_port}/postgres");

    let pool = connect(&url).await.expect("connect to postgres");
    // Migrations run cleanly and are idempotent when executed twice.
    run_migrations(&pool).await.expect("first migrate");
    run_migrations(&pool).await.expect("second migrate");

    // Choir
    let choirs = PgChoirRepository::new(pool.clone());
    let choir = Choir::new_default("c1");
    choirs.save(&choir).await.unwrap();
    let loaded_choir = choirs.find_by_id("c1").await.unwrap().expect("choir exists");
    assert_eq!(loaded_choir.id, "c1");
    assert_eq!(loaded_choir.voices.len(), 4);

    // Notice
    let notices = PgNoticeRepository::new(pool.clone());
    let notice = Notice {
        id: "n1".into(),
        choir_id: "c1".into(),
        text: "Rehearsal Friday".into(),
        active: true,
        created_at: "2026-12-20T10:00:00.000Z".into(),
        updated_at: "2026-12-20T10:00:00.000Z".into(),
    };
    notices.save(&notice).await.unwrap();
    assert_eq!(notices.list_by_choir("c1").await.unwrap().len(), 1);
    assert!(notices.delete("n1").await.unwrap());
    assert!(notices.list_by_choir("c1").await.unwrap().is_empty());

    // Song + duplicate check
    let songs = PgSongRepository::new(pool.clone());
    let song: Song = serde_json::from_value(json!({
        "id": "s1",
        "choirId": "c1",
        "presentationId": "",
        "title": "Ação de Graças",
        "titleNorm": "acao de gracas",
        "published": true,
        "status": "ativa",
        "createdAt": "2026-12-20T10:00:00.000Z",
        "updatedAt": "2026-12-20T10:00:00.000Z",
        "files": []
    }))
    .unwrap();
    songs.save(&song).await.unwrap();
    assert!(songs.title_taken("c1", "acao de gracas", "other").await.unwrap());
    assert!(!songs.title_taken("c1", "acao de gracas", "s1").await.unwrap());

    // Presentation with N:N song reference
    let presentations = PgPresentationRepository::new(pool.clone());
    let pres = Presentation {
        id: "p1".into(),
        choir_id: "c1".into(),
        name: "Christmas".into(),
        status: "publicada".into(),
        order: Number::from(1),
        drive_url: None,
        published: Some(true),
        songs: Some(vec![PresentationSongRef {
            song_id: "s1".into(),
            order: Number::from(1),
            note: Some("Opening".into()),
        }]),
        date: Some("2026-12-25".into()),
        dates: vec!["2026-12-25".into()],
        time: None,
        active_from: None,
        active_until: None,
    };
    presentations.save(&pres).await.unwrap();
    let loaded_pres = presentations.find_by_id("p1").await.unwrap().unwrap();
    assert_eq!(loaded_pres.songs.unwrap()[0].song_id, "s1");

    // SongFileCatalog attach with replace=slot & versioning
    let file_catalog = PgSongFileCatalog::new(pool.clone());
    let f1 = NewSongFile {
        id: "f1".into(),
        song_id: "s1".into(),
        kind: "pdf".into(),
        label: "PDF".into(),
        voice_id: None,
        file_name: "v1.pdf".into(),
        storage_key: "s1--v1.pdf".into(),
        mime_type: "application/pdf".into(),
        size_bytes: 1000,
        duration_sec: None,
        uploaded_at: "2026-12-20T10:01:00.000Z".into(),
    };
    let res1 = file_catalog
        .attach_file("s1", &f1, ReplaceMode::Slot, "2026-12-20T10:01:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert!(res1.attached);

    let f2 = NewSongFile {
        id: "f2".into(),
        storage_key: "s1--v2.pdf".into(),
        file_name: "v2.pdf".into(),
        size_bytes: 2000,
        uploaded_at: "2026-12-20T10:02:00.000Z".into(),
        ..f1.clone()
    };
    let res2 = file_catalog
        .attach_file("s1", &f2, ReplaceMode::Slot, "2026-12-20T10:02:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert!(res2.attached);
    let files = res2.song["files"].as_array().unwrap();
    assert_eq!(files.len(), 2);
    assert_eq!(files.iter().find(|f| f["id"] == "f1").unwrap()["active"], false);
    assert_eq!(files.iter().find(|f| f["id"] == "f2").unwrap()["active"], true);
    assert_eq!(files.iter().find(|f| f["id"] == "f2").unwrap()["version"], 2);

    // Total bytes via PgStoredFiles
    let stored = PgStoredFiles::new(pool.clone(), Arc::new(InMemoryFileStore::default()));
    assert_eq!(stored.total_bytes().await.unwrap(), 3000);

    // Detach file
    assert!(file_catalog.find_song_file("s1", "f2").await.unwrap().is_some());
    let after_detach = file_catalog
        .detach_file("s1", "f2", "2026-12-20T10:03:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(after_detach["files"].as_array().unwrap().len(), 1);

    // Pending uploads
    file_catalog
        .create_pending_upload(&PendingUpload {
            storage_key: "s1--orphan.pdf".into(),
            song_id: "s1".into(),
            kind: "pdf".into(),
            label: "PDF".into(),
            voice_id: None,
            file_name: "o.pdf".into(),
            mime_type: "application/pdf".into(),
            declared_size: 123,
            replace_mode: "slot".into(),
            duration_sec: None,
            created_by: "r@x.y".into(),
            created_at: "2026-12-18T00:00:00.000Z".into(),
            expires_at: "2026-12-18T00:05:00.000Z".into(),
        })
        .await
        .unwrap();
    assert_eq!(
        file_catalog
            .list_expired_pending_uploads("2026-12-19T00:00:00.000Z")
            .await
            .unwrap()
            .len(),
        1
    );
    file_catalog.delete_pending_upload("s1--orphan.pdf").await.unwrap();
    assert!(file_catalog.find_pending_upload("s1--orphan.pdf").await.unwrap().is_none());

    // Cron runs
    let cron_runs = PgCronRunRepository::new(pool.clone());
    cron_runs
        .record_run(DEFAULT_JOB_NAME, "2026-12-20T06:00:00.000Z")
        .await
        .unwrap();
    cron_runs
        .record_run(DEFAULT_JOB_NAME, "2026-12-21T06:00:00.000Z")
        .await
        .unwrap();
    assert_eq!(
        cron_runs.last_run(DEFAULT_JOB_NAME).await.unwrap().as_deref(),
        Some("2026-12-21T06:00:00.000Z")
    );

    // Trash & expired trash lookup
    assert!(songs
        .mark_deleted("s1", "2026-12-10T00:00:00.000Z", "2026-12-10T00:00:00.000Z")
        .await
        .unwrap());
    assert_eq!(
        songs
            .list_expired_trash(None, "2026-12-20T00:00:00.000Z")
            .await
            .unwrap()
            .len(),
        1
    );
    songs.delete_permanently("s1").await.unwrap();
    assert!(songs.find_by_id("s1").await.unwrap().is_none());
}
