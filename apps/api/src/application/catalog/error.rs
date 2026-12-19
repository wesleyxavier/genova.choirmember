use thiserror::Error;

use crate::application::error::RepositoryError;

/// Failure of a catalog use case. The first three carry a message that is safe
/// to show to the client; `Repository` never reaches the client.
#[derive(Debug, Error)]
pub enum DataError {
    #[error("{0}")]
    Validation(String),
    #[error("{0}")]
    NotFound(String),
    #[error("{0}")]
    Conflict(String),
    #[error(transparent)]
    Repository(#[from] RepositoryError),
}

pub type DataResult<T> = Result<T, DataError>;

impl DataError {
    pub fn validation(message: impl Into<String>) -> Self {
        DataError::Validation(message.into())
    }

    pub fn not_found(message: impl Into<String>) -> Self {
        DataError::NotFound(message.into())
    }

    pub fn conflict(message: impl Into<String>) -> Self {
        DataError::Conflict(message.into())
    }
}
