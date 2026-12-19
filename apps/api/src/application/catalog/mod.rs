//! Use cases of the choir catalog (choir, notices, presentations, songs,
//! storage usage and trash purge) and the ports they need.

pub mod choir_service;
pub mod error;
pub mod notice_service;
pub mod ports;
pub mod presentation_service;
pub mod song_service;
pub mod storage_service;

pub use error::{DataError, DataResult};
