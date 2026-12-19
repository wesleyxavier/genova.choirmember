use thiserror::Error;

/// Infrastructure failure. The message never reaches the HTTP client.
#[derive(Debug, Error)]
#[error("{0}")]
pub struct RepositoryError(pub String);

impl RepositoryError {
    pub fn new(message: impl Into<String>) -> Self {
        Self(message.into())
    }
}

pub type RepoResult<T> = Result<T, RepositoryError>;
