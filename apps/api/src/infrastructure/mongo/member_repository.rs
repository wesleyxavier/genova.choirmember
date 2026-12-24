//! MongoDB implementation of `MemberRepository` with unique `{ choir_id, email }` index.

use async_trait::async_trait;
use mongodb::bson::{doc, Document};
use mongodb::options::IndexOptions;
use mongodb::{Collection, Database, IndexModel};
use serde::{Deserialize, Serialize};

use super::catalog_support::collect;
use super::map_err;
use crate::application::catalog::ports::MemberRepository;
use crate::application::error::{RepoResult, RepositoryError};
use crate::domain::member::{normalize_member_email, Member};
use crate::domain::session::Role;

pub const MEMBERS_COLLECTION: &str = "members";

#[derive(Debug, Clone, Serialize, Deserialize)]
struct MemberDoc {
    id: String,
    choir_id: String,
    email: String,
    role: String,
    #[serde(default)]
    display_name: Option<String>,
    created_at: String,
    updated_at: String,
}

impl From<&Member> for MemberDoc {
    fn from(m: &Member) -> Self {
        Self {
            id: m.id.clone(),
            choir_id: m.choir_id.clone(),
            email: normalize_member_email(&m.email),
            role: m.role.as_str().to_string(),
            display_name: m.display_name.clone(),
            created_at: m.created_at.clone(),
            updated_at: m.updated_at.clone(),
        }
    }
}

impl TryFrom<MemberDoc> for Member {
    type Error = RepositoryError;

    fn try_from(d: MemberDoc) -> Result<Self, Self::Error> {
        let role = Role::parse(&d.role)
            .ok_or_else(|| RepositoryError::new("invalid member role in database"))?;
        Ok(Self {
            id: d.id,
            choir_id: d.choir_id,
            email: d.email,
            role,
            display_name: d.display_name,
            created_at: d.created_at,
            updated_at: d.updated_at,
        })
    }
}

pub struct MongoMemberRepository {
    collection: Collection<MemberDoc>,
}

impl MongoMemberRepository {
    pub fn new(db: &Database) -> Self {
        Self { collection: db.collection(MEMBERS_COLLECTION) }
    }
}

pub async fn ensure_indexes(db: &Database) -> RepoResult<()> {
    let unique_email = IndexModel::builder()
        .keys(doc! { "choir_id": 1, "email": 1 })
        .options(IndexOptions::builder().unique(true).build())
        .build();
    let by_id = IndexModel::builder()
        .keys(doc! { "id": 1 })
        .options(IndexOptions::builder().unique(true).build())
        .build();
    db.collection::<Document>(MEMBERS_COLLECTION)
        .create_indexes([unique_email, by_id])
        .await
        .map_err(map_err)?;
    Ok(())
}

#[async_trait]
impl MemberRepository for MongoMemberRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Member>> {
        let cursor = self
            .collection
            .find(doc! { "choir_id": choir_id })
            .await
            .map_err(map_err)?;
        let docs = collect(cursor).await?;
        let mut members: Vec<Member> = docs
            .into_iter()
            .map(Member::try_from)
            .collect::<RepoResult<Vec<_>>>()?;
        members.sort_by(|a, b| {
            let rank = |r: Role| match r {
                Role::Conductor => 0,
                Role::Chorister => 1,
            };
            rank(a.role).cmp(&rank(b.role)).then_with(|| a.email.cmp(&b.email))
        });
        Ok(members)
    }

    async fn find_by_email(&self, choir_id: &str, email: &str) -> RepoResult<Option<Member>> {
        let normalized = normalize_member_email(email);
        let found = self
            .collection
            .find_one(doc! { "choir_id": choir_id, "email": normalized })
            .await
            .map_err(map_err)?;
        found.map(Member::try_from).transpose()
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Member>> {
        let found = self
            .collection
            .find_one(doc! { "id": id })
            .await
            .map_err(map_err)?;
        found.map(Member::try_from).transpose()
    }

    async fn create(&self, member: &Member) -> RepoResult<()> {
        let doc = MemberDoc::from(member);
        self.collection.insert_one(doc).await.map_err(map_err)?;
        Ok(())
    }

    async fn update_role(&self, id: &str, role: Role, updated_at: &str) -> RepoResult<Option<Member>> {
        let res = self
            .collection
            .update_one(
                doc! { "id": id },
                doc! { "$set": { "role": role.as_str(), "updated_at": updated_at } },
            )
            .await
            .map_err(map_err)?;
        if res.matched_count == 0 {
            return Ok(None);
        }
        self.find_by_id(id).await
    }

    async fn update_display_name(&self, id: &str, display_name: &str, updated_at: &str) -> RepoResult<()> {
        self.collection
            .update_one(
                doc! { "id": id },
                doc! { "$set": { "display_name": display_name, "updated_at": updated_at } },
            )
            .await
            .map_err(map_err)?;
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        let res = self
            .collection
            .delete_one(doc! { "id": id })
            .await
            .map_err(map_err)?;
        Ok(res.deleted_count > 0)
    }
}
