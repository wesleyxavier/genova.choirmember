# syntax=docker/dockerfile:1
# Standalone Docker image for genova-choirmember-api on Vercel Container Runtime.
# Runs the Axum TCP server (src/main.rs, binary `api-local`) with MongoDB enabled
# and default PORT=8080 so no PORT env var is required.

FROM rust:1.92-bookworm AS builder
WORKDIR /build
COPY Cargo.toml ./
COPY src ./src
COPY api ./api
RUN cargo build --release --bin api-local

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --no-create-home --uid 10001 coral
COPY --from=builder /build/target/release/api-local /usr/local/bin/api
ENV PORT=8080
USER coral
EXPOSE 8080
CMD ["api"]
