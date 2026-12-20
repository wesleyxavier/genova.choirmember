# syntax=docker/dockerfile:1
# Build context: repository root (see docker/compose.app.yml).

# 1) Web: Vite build -> apps/web/dist (the .wasm is already in apps/web/public/wasm)
FROM node:22-bookworm-slim AS web
WORKDIR /build/apps/web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY apps/web/ ./
RUN npm run build

# 2) API: Axum release binary
FROM rust:1-bookworm AS api
RUN apt-get update \
    && apt-get install -y --no-install-recommends cmake \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY Cargo.toml Cargo.lock ./
COPY apps/api apps/api
RUN cargo build --release -p api --bin api-local

# 3) Runtime: one container serves /api/*, /config.json and the SPA
FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --no-create-home --uid 10001 coral
COPY --from=api /build/target/release/api-local /usr/local/bin/api
COPY --from=web /build/apps/web/dist /app/dist
ENV PORT=8080 \
    STATIC_DIR=/app/dist
USER coral
EXPOSE 8080
CMD ["api"]
