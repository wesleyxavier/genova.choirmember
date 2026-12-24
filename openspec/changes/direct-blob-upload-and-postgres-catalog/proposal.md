## Why

Na Vercel Hobby, PDF e áudio falham no limite de 4,5 MB por request/response (`413 FUNCTION_PAYLOAD_TOO_LARGE`), porque os bytes passam pela API Rust. A duração máxima da função (300 s com Fluid Compute) não é o gargalo. O catálogo também depende do MongoDB sem migrations versionadas, e iPhones antigos não tocam Opus.

## What Changes

- **Upload e download direto no Vercel Blob:** a API Rust autoriza (sessão, papel, tipo, tamanho) e emite credencial ou URL temporária de 1 arquivo. O navegador envia e baixa direto do bucket, com `Range` 206. Um endpoint de confirmação confere o objeto (`stat`) antes de gravar o registro.
- **Limite único de 4,5 MB** para PDF e áudio (antes 10 MB).
- **BREAKING:** o áudio deixa de ser Opus e passa a ser **AAC em `.m4a`** (estéreo, teto de 96 kbps, bitrate reduzido para caber em 4,5 MB). Reverte a decisão do PRD que descartou AAC. O piso de bitrate fica **a definir**.
- **BREAKING:** `POST /api/songs/{id}/files` (multipart) e `GET /api/files/{key}` (stream) deixam de existir; o `GridFsFileStore` é removido.
- **Catálogo em Supabase PostgreSQL** (músicas, apresentações, registros de arquivo só com `storageKey`), com **SQLx e migrations**; produção usa o **session pooler**. Rascunho, notificações, sessões, rate limit e idempotência **ficam no MongoDB**. Sem migração de dados.
- **Cron:** `pg_cron` + `pg_net` chamam 2 rotas da API (`Authorization: Bearer CRON_SECRET`). Rota A grava a última execução em `cron_runs`; rota B apaga sessões expiradas e a lixeira vencida de 30 dias (inclusive o objeto no Blob).
- **Emulador do Blob** em Node.js + Express para dev local, com as mesmas rotas num host local; PostgreSQL local no `docker/compose.app.yml`; local começa zerado.
- **Documentação** (README, AGENTS.md, PRD, casos E2E, hierarquia) atualizada e a change arquivada antes do PR.

## Capabilities

### New Capabilities
- `direct-file-upload`: autorização, envio direto ao Blob, confirmação idempotente e limites de 4,5 MB.
- `direct-file-download`: URL temporária por sessão e papel, com `Range` 206 e regras de acesso do coralista.
- `audio-m4a-encoding`: conversão no navegador para AAC `.m4a` estéreo, com redução de bitrate.
- `postgres-catalog`: catálogo no PostgreSQL via SQLx, migrations, session pooler e portas por adaptador.
- `scheduled-maintenance`: rotas A e B do cron, `cron_runs`, `CRON_SECRET`, limpeza de sessões e lixeira.
- `local-blob-emulator`: emulador Express do Blob e Postgres local para dev e testes.

### Modified Capabilities
<!-- Nenhuma. As specs principais em openspec/specs/ descrevem a fase antiga (IndexedDB, Dropbox, Drive, Netlify) e não refletem a stack atual; não são alteradas aqui. -->

## Impact

- **API (`apps/api/`):** `application/file_store.rs`, `file_service.rs`, `presentation/handlers/files.rs`, `di/files.rs`, `domain/files.rs`, `config.rs`, catálogo (`application/catalog/`), `infrastructure/mongo/gridfs_file_store.rs` (removido), novo `infrastructure/postgres/`, `infrastructure/blob/`, rotas de cron, `migrations/`.
- **Web (`apps/web/`):** `offline-files.client.ts`, `http-song.repository.ts`, `api-client.ts`, encoder de áudio (`crates/opus-wasm/` → encoder AAC), cache offline do PWA.
- **Novo app:** `apps/blob-emulator/` (Node.js + Express).
- **Infra:** `docker/compose.app.yml` (Postgres), `Dockerfile.api.vercel`, `vercel.json`, envs (`BLOB_READ_WRITE_TOKEN`, `DATABASE_URL`, `CRON_SECRET`, `FILE_STORE`).
- **Dependências:** `sqlx`, cliente do Vercel Blob, `express`.
- **Docs:** README, AGENTS.md (raiz e do projeto), `docs/PRD.md`, `docs/casos-de-uso-e2e-etapa-1.md`, `docs/hierarquia-coral-jardim-alvorada.md`.
