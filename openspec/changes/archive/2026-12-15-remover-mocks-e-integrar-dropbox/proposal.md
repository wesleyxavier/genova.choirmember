# Proposal — Remover Mocks Estáticos e Integrar Dropbox API

## Why
O app atualmente inicia com dados fake chumbados (`indexeddb-seed.ts`) e armazena arquivos apenas localmente. Precisamos iniciar o app limpo (sem mocks estáticos), integrar o **Dropbox API** (plano gratuito) com um **Configurador de Provedores de Storage** (preparado também para Google Drive no futuro), e baixar/padronizar músicas em background no aparelho do coralista via **Web Worker + Rust WASM (`worker/`)**.

## What Changes
1. **Remoção de Mocks Estáticos:** remover `indexeddb-seed.ts` e chamadas `ensureIndexedDbSeeded()`, iniciando o app vazio até o regente cadastrar dados reais (ou o Spec 2 popular via E2E).
2. **Configurador de Storage (`0` / `1` / `2+` provedores):**
   - `0` provedores ativos -> bloqueia criação de apresentação/pasta.
   - `1` provedor ativo -> seleciona automaticamente sem mostrar seletor.
   - `2+` provedores ativos -> permite escolher (`dropbox` | `google_drive`) ao criar apresentação.
3. **Dropbox API via Route Handlers (`/api/storage/*`):**
   - `GET /api/storage/providers` (lê status do `.env.local` sem expor tokens).
   - `POST /api/storage/dropbox/upload`, `GET /api/storage/dropbox/list`, `GET /api/storage/dropbox/download`.
4. **Web Worker + Rust WASM (`worker/`):**
   - Ao entrar na apresentação atual, Web Worker baixa arquivos em background; se WAV/FLAC, padroniza via crate Rust WASM (`worker/`) para AAC/M4A 160–192 kbps e salva no `IndexedDB`/`Cache API` do celular.

## Out of Scope
- Integração real com Google Drive API (apenas interface/configurador preparado).
- Suite E2E que cria os dados de teste via UI (Spec 2: `e2e-criacao-dados-teste`).
