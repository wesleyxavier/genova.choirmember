FROM rust:1.83-bookworm AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    clang \
    lld \
    llvm \
    curl \
    ca-certificates \
    wabt \
    && rm -rf /var/lib/apt/lists/*

# Install wasm32-unknown-unknown target
RUN rustup target add wasm32-unknown-unknown

# Download WASI sysroot (provides C99 headers + libc/libm for wasm32)
ARG WASI_SDK_VERSION=24.0
RUN ARCH=$(dpkg --print-architecture) && \
    if [ "$ARCH" = "amd64" ]; then WASI_ARCH="x86_64-linux"; else WASI_ARCH="arm64-linux"; fi && \
    curl -fsSL "https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-24/wasi-sdk-${WASI_SDK_VERSION}-${WASI_ARCH}.tar.gz" -o /tmp/wasi-sdk.tar.gz && \
    mkdir -p /opt/wasi-sdk && \
    tar -xzf /tmp/wasi-sdk.tar.gz -C /opt/wasi-sdk --strip-components=1 && \
    rm /tmp/wasi-sdk.tar.gz

# Download libopus source
ARG OPUS_VERSION=1.5.2
RUN curl -fsSL "https://downloads.xiph.org/releases/opus/opus-${OPUS_VERSION}.tar.gz" -o /tmp/opus.tar.gz && \
    mkdir -p /opt/opus && \
    tar -xzf /tmp/opus.tar.gz -C /opt/opus --strip-components=1 && \
    rm /tmp/opus.tar.gz

ENV OPUS_SRC_DIR=/opt/opus
ENV WASI_SYSROOT=/opt/wasi-sdk/share/wasi-sysroot
ENV CC_wasm32_unknown_unknown=/opt/wasi-sdk/bin/clang
ENV AR_wasm32_unknown_unknown=/opt/wasi-sdk/bin/llvm-ar

WORKDIR /workspace
COPY Cargo.toml build.rs ./
COPY src ./src

RUN cargo build --target wasm32-unknown-unknown --release && \
    cp target/wasm32-unknown-unknown/release/opus_wasm.wasm /opus_encoder.wasm && \
    wasm-objdump -x /opus_encoder.wasm > /wasm_exports.txt
