FROM rust:1-bookworm AS builder
RUN rustup target add wasm32-unknown-unknown
WORKDIR /work
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --target wasm32-unknown-unknown
