//! PostgreSQL implementation of `MemberRepository` using runtime `sqlx::query`.

use async_trait::async_trait;
use sqlx::postgres::PgRow;
use sqlx::{PgPool, Row};

use super::map_err;
use crate::application::catalog::ports::MemberRepository;
use crate::application::error::{RepoResult, RepositoryError};
use crate::domain::member::{normalize_member_email, Member};
use crate::domain::session::Role;

pub struct PgMemberRepository {
    pool: PgPool,
}

impl PgMemberRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

fn row_to_member(row: PgRow) -> RepoResult<Member> {
    let role_str: String = row.try_get("role").map_err(map_err)?;
    let role = Role::parse(&role_str)
        .ok_or_else(|| RepositoryError::new("invalid member role in database"))?;
    Ok(Member {
        id: row.try_get("id").map_err(map_err)?,
        choir_id: row.try_get("choir_id").map_err(map_err)?,
        email: row.try_get("email").map_err(map_err)?,
        role,
        display_name: row.try_get("display_name").map_err(map_err)?,
        created_at: row.try_get("created_at").map_err(map_err)?,
        updated_at: row.try_get("updated_at").map_err(map_err)?,
    })
}

#[async_trait]
impl MemberRepository for PgMemberRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Member>> {
        let rows = sqlx::query(
            "SELECT id, choir_id, email, role, display_name, created_at, updated_at
             FROM members
             WHERE choir_id = $1
             ORDER BY CASE role WHEN 'conductor' THEN 0 ELSE 1 END, email ASC",
        )
        .bind(choir_id)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        rows.into_iter().map(row_to_member).collect()
    }

    async fn find_by_email(&self, choir_id: &str, email: &str) -> RepoResult<Option<Member>> {
        let normalized = normalize_member_email(email);
        let row = sqlx::query(
            "SELECT id, choir_id, email, role, display_name, created_at, updated_at
             FROM members
             WHERE choir_id = $1 AND email = $2",
        )
        .bind(choir_id)
        .bind(normalized)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        row.map(row_to_member).transpose()
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Member>> {
        let row = sqlx::query(
            "SELECT id, choir_id, email, role, display_name, created_at, updated_at
             FROM members
             WHERE id = $1",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        row.map(row_to_member).transpose()
    }

    async fn create(&self, member: &Member) -> RepoResult<()> {
        let normalized = normalize_member_email(&member.email);
        sqlx::query(
            "INSERT INTO members (id, choir_id, email, role, display_name, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)",
        )
        .bind(&member.id)
        .bind(&member.choir_id)
        .bind(normalized)
        .bind(member.role.as_str())
        .bind(&member.display_name)
        .bind(&member.created_at)
        .bind(&member.updated_at)
        .execute(&self.pool)
        .await
        .map_err(map_err)?;
        Ok(())
    }

    async fn update_role(&self, id: &str, role: Role, updated_at: &str) -> RepoResult<Option<Member>> {
        let row = sqlx::query(
            "UPDATE members
             SET role = $2, updated_at = $3
             WHERE id = $1
             RETURNING id, choir_id, email, role, display_name, created_at, updated_at",
        )
        .bind(id)
        .bind(role.as_str())
        .bind(updated_at)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        row.map(row_to_member).transpose()
    }

    async fn update_display_name(&self, id: &str, display_name: &str, updated_at: &str) -> RepoResult<()> {
        sqlx::query(
            "UPDATE members
             SET display_name = $2, updated_at = $3
             WHERE id = $1",
        )
        .bind(id)
        .bind(display_name)
        .bind(updated_at)
        .execute(&self.pool)
        .await
        .map_err(map_err)?;
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        let res = sqlx::query("DELETE FROM members WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(map_err)?;
        Ok(res.rows_affected() > 0)
    }
}
