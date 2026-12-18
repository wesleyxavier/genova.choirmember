//! Pure business rules. No dependency on axum, mongodb or I/O.

pub mod idempotency;
pub mod rate_limit;
pub mod session;
