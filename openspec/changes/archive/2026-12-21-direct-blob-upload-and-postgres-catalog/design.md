## Context

**Estado atual (verificado no código):**
- `POST /api/songs/{id}/files` recebe multipart de até 10 MiB e grava no GridFS (`FileService::attach` → `FileStore::put`), em [file_service.rs](apps/api/src/application/file_service.rs) e [handlers/files.rs](apps/api/src/presentation/handlers/files.rs). `GET /api/files/{key}` transmite os bytes com `Range` 206 pela API.
- A porta `FileStore` ([file_store.rs](apps/api/src/application/file_store.rs)) já isola o storage (`put`, `stat`, `read`, `delete`). `SongFileCatalog` cuida do vínculo com a música (`attach_file`, `find_song_by_active_file_key`, `list_presentations`).
- Sessões ficam no MongoDB (`SessionRepository`), com hash do id, expiração e teto por conta.
- O áudio é convertido no navegador para Opus por `crates/opus-wasm/` (`opus_encoder.wasm`), com teto de 96 kbps.
- Compose atual: `docker/compose.app.yml` e `docker/compose.e2e.yml`. Deploy: `Dockerfile.api.vercel` (container único servindo `/api/*` e a SPA).

**Problema:** a Vercel Hobby limita o body a 4,5 MB (`413`). A duração máxima (300 s) não é o gargalo.

**Restrições:** nunca presumir; Clean Architecture com DIP; código em inglês; i18n nos 3 idiomas; sem credencial no front; sem `.env` lido por agente; Docker para Rust e Node; sem migração de dados.

## Goals / Non-Goals

**Goals:**
- Upload e download direto no Vercel Blob, sem bytes na Vercel Function.
- Limite único de 4,5 MB; áudio em AAC `.m4a` com redução de bitrate.
- Catálogo em PostgreSQL (SQLx + migrations), sessões e o restante no MongoDB.
- Cron de manutenção via `pg_cron` + `pg_net`.
- Emulador local do Blob (Node.js + Express) e ambiente local zerado.
- Documentação atualizada e change arquivada antes do PR.

**Non-Goals:**
- Migrar dados do Mongo ou do GridFS.
- Mover rascunho, notificações, sessões, rate limit e idempotência para o Postgres.
- Mudar o design das telas (`ux-design.md` é N/A).
- Outro provedor de bucket; uploads resumíveis; arquivos acima de 4,5 MB.
- Definir o piso de bitrate (fica a definir pelo dono).

## Decisions

### D1. Fluxo em três passos: autorizar, enviar direto, confirmar
1. `POST /api/songs/{id}/files/authorize` valida sessão `conductor`, `type`, `label`, nome, MIME e tamanho declarado (≤ 4,5 MiB) e devolve `{ key, uploadToken, uploadUrl, expiresAt }`. A API grava um registro pendente (`pending_uploads`: chave, música, autor, expiração) no Postgres.
2. O navegador envia direto ao Blob com o token.
3. `POST /api/songs/{id}/files/confirm` (com `Idempotency-Key`) faz `stat` no objeto (existência, tamanho real, MIME), confere o registro pendente e chama `attach_file`. Falha de validação apaga o objeto.

**Por quê:** a API nunca recebe bytes e continua dona das regras (papel, tipo, limite, vínculo). O `stat` impede confiar no tamanho declarado pelo cliente.
**Alternativa descartada:** upload sem confirmação (o Blob chama um webhook). Rejeitada por depender de callback público e dificultar o teste local.

### D2. Porta `FileStore` evolui para emitir credenciais
`FileStore` ganha `issue_upload(key, max_bytes, mime, ttl)`, `issue_download(key, ttl)`, mantém `stat` e `delete`; `put`/`read` saem da porta (o GridFS é removido). `FileService` ganha `authorize_upload`, `confirm_upload`, `issue_download` e `delete_file`, reaproveitando `assert_chorister_access` e `is_song_readable_by_choristers`.
**Adaptadores:** `BlobFileStore` (produção, HTTP para o Vercel Blob) e o mesmo `BlobFileStore` apontando para o emulador local (`FILE_STORE=local`), sem implementação Rust própria do emulador. Um `MemoryFileStore` falso serve aos testes unitários.
**Por quê:** a mesma classe cobre produção e dev, e o contrato é exercitado também no emulador.

### D3. Rotas novas e removidas
- **Novas:** `POST /api/songs/{id}/files/authorize`, `POST /api/songs/{id}/files/confirm`, `GET /api/files/{key}/url`, `DELETE /api/songs/{id}/files/{fileId}` (se ainda não existir equivalente), `POST /api/cron/heartbeat`, `POST /api/cron/cleanup`.
- **Removidas (BREAKING):** `POST /api/songs/{id}/files` multipart e `GET /api/files/{key}` por stream. O `upload_body_limit` e o middleware de `Content-Length` saem.
- O contrato exato (corpo, códigos) é fixado em `specs/` e nos testes funcionais antes da implementação do front.

### D4. Limite de 4,5 MiB
`MAX_FILE_BYTES` = 4,5 × 1024 × 1024 = 4.718.592 bytes, aplicado no front, na autorização, na credencial (tamanho máximo) e na confirmação. É uma regra de produto, não um limite técnico da Vercel (o upload direto a contorna).

### D5. Credencial do Blob
A API usa `BLOB_READ_WRITE_TOKEN` (ou `VERCEL_OIDC_TOKEN` + `x-vercel-blob-store-id`) e nunca os repassa ao navegador. Ao navegador vão apenas URLs pré-assinadas (`PUT` / `GET` / `HEAD`) restritas a 1 objeto, MIME, tamanho e expiração curta (60 a 300 s).

**Resultado parcial do spike S1 (verificado no código-fonte oficial em 2026-12-20):**
- **Store existente:** `choirmember` (`store_hKcEwMltIsdmwe7Z`, região `iad1`, **`access: private`**, base `hkcewmltisdmwe7z.private.blob.vercel-storage.com`, `0` arquivos, **`totalConnectedProjects: 0`**).
- **Apache OpenDAL (`services-vercel-blob`) descartado para store privado:** em `apache/opendal` `core/services/vercel-blob/src/core.rs`, `upload()` não envia `x-vercel-blob-access: private`, `download()` faz `GET` sem assinatura/Authorization e não há suporte a `/signed-token`.
- **Protocolo HTTP oficial (`@vercel/blob`, API v13) suportável direto em Rust (`reqwest` + `hmac` + `sha2` + `base64`, sem sidecar Node/Python):**
  - Base URL: `https://vercel.com/api/blob` (substituível por `BLOB_EMULATOR_URL` no dev local).
  - Headers comuns: `x-api-version: 13`, `x-vercel-blob-store-id: <storeId>`, `authorization: Bearer <token>`.
  - `POST /signed-token` com `{ pathname, operations, validUntil, maximumSizeInBytes, allowedContentTypes }` devolve `{ delegationToken, clientSigningToken }`.
  - `presignUrl` é **100% local** (sem chamada extra): `canonical = lines.sort().join("\n")` com `operation=<op>`, `pathname=<path>` e pares de query (`vercel-blob-valid-until`, `vercel-blob-maximum-size-in-bytes`, `vercel-blob-allowed-content-types`, `vercel-blob-add-random-suffix`, `vercel-blob-allow-overwrite`, `vercel-blob-cache-control-max-age`, `vercel-blob-if-match`, `vercel-blob-ttl-days`, `vercel-blob-callback-url`, `vercel-blob-callback-token-payload`). Assinatura: `base64url(HMAC-SHA256(clientSigningToken, canonical))`.
  - Query finais anexadas: `vercel-blob-delegation` e `vercel-blob-signature`.
  - URL `PUT`: `https://vercel.com/api/blob/?pathname=<path>&...`.
  - URL `GET`/`HEAD` privada: `https://<storeId>.private.blob.vercel-storage.com/<path>?...`.
- **Resultado ao vivo do spike S1 (concluído em 2026-12-20, `store_hKcEwMltIsdmwe7Z`, áudios reais de `C:\Users\User\Music`):**
  - `POST /signed-token` (`x-api-version: 13`, `RW_TOKEN`) → **OK**.
  - `OPTIONS` (CORS preflight `PUT`) → **`200 OK`** (`acao=*`, `acam=PUT,OPTIONS,POST,DELETE`).
  - `PUT` direto sem Bearer (`bon jovi.mp3`, `641.148` B) → **`200 OK` (`621 ms`)**, `acao=*`.
  - `PUT` direto acima de `4,5 MiB` (`Aerosmith - Dream On.mp3`, `7.552.731` B) → **`403 Forbidden`** (`"the file length cannot be greater than 4718592 bytes"`). Limite validado no servidor.
  - `GET` sem assinatura (privacidade) → **`403 Forbidden`**.
  - `GET` assinado com `Range: bytes=0-1023` → **`206 Partial Content`** (`bytes=1024`, `content-range: bytes 0-1023/641148`, `content-type: audio/mpeg`, `acao=*`), tanto com cache quanto com `?cache=0`. **Nota:** houve ~`3 s` de propagação após o `PUT` (`try 1` e `try 2` retornaram `404` antes do `206`).
  - `GET /api/blob?url=<url>` (server `stat` com Bearer) → **`200 OK`** imediato. **Usar este endpoint no `/confirm`** (pois `HEAD` assinado retornou `404`).
  - `POST /api/blob/delete` → **`200 OK`** (store voltou para `0` arquivos).
  - **Pegadinhas obrigatórias para a implementação:**
    1. Host privado correto: `<storeId_sem_prefixo_store_em_minusculo>.private.blob.vercel-storage.com` (com `store_` retorna `400 Store ID not found`).
    2. `OPTIONS` em `GET` privado retorna `403` (`acah=content-type`) e `aceh=null` (`Content-Range` não exposto no `fetch` JS). Portanto: no navegador, usar **`<audio src="<signedUrl>">`** para streaming direto ou **`GET` simples sem header `Range`** para salvar no `Cache Storage` (o Service Worker já serve `Range 206` local).
    3. **Veredito S1: Vercel Blob aprovado!** Implementar `BlobFileStore` direto em Rust (`reqwest` + `hmac` + `sha2` + `base64`), sem OpenDAL e sem sidecar Node/Python.

### D6. Áudio AAC `.m4a`
Substitui Opus por AAC LC em `.m4a` (`audio/mp4`), estéreo, teto de 96 kbps, **piso de 32 kbps**, bitrate-alvo `min(96, original, 4,5 MiB × 8 ÷ duração)` com margem, sem nunca usar mono.
**Reverte** a decisão do PRD (`PRD.md` lista AAC como descartado). Afeta `crates/opus-wasm/`, `opus-wasm.encoder.ts`, `opus-encoder.worker.ts`, `resolve_mime_type` e os docs.

**Resultado do spike S2 (pesquisa verificada em 2026-12-20):**
- **WebCodecs `AudioEncoder` (`mp4a.40.2`) + `mediabunny` (`mp4-muxer` foi depreciado):**
  - Rápido e sem `.wasm` pesado, funciona em Chrome/Edge (Win/macOS/Android) e **Safari 26+**.
  - **Pegadinhas:** **não** funciona no **Firefox** (nenhuma plataforma), **não** funciona no **Safari 16.4–18.7** (WebCodecs sem `AudioEncoder`), e falha em **Chrome/Linux** sem encoder AAC do SO. Obrigatório checar `AudioEncoder.isConfigSupported(...)`.
  - Não usar `mp4-muxer` (depreciado); o sucessor oficial é **`mediabunny`** (MPL-2.0, zero deps).
- **`ffmpeg.wasm` single-thread (`@ffmpeg/core-st`):**
  - Roda sem `SharedArrayBuffer`/COOP/COEP, porém o `.wasm` tem **`~31–32 MB` não comprimido** (`~10 MB` gzip) — estoura o `maximumFileSizeToCacheInBytes: 5 MB` do Serwist e pesa demais em mobile/PWA. Descartado.
- **`fdk-aac` (C/FFI):** licença incompatível com GPL e sem cessão de patentes. Descartado.
- **Pure-Rust `rusty_aac` (`2.3.1`, `2026-12-17`, Apache-2.0, sem C/FFI) — recomendação principal:**
  - Encoder AAC-LC e decoder AAC em Rust puro, sem C/FFI nem COOP/COEP; roda em **todos** os browsers (Firefox, Safari/iPhone antigo, Chrome, Linux).
  - Mantém o pipeline `crates/` → `apps/web/public/wasm/` já existente (renomear `crates/opus-wasm/` → `crates/aac-wasm/`, eliminando o `cc = "1.2"`).
  - **Pegadinhas para validar no protótipo antes de implementar o front:**
    1. Testar build `wasm32-unknown-unknown` com `--no-default-features` (a feature default é `simd`, que pode exigir ajuste para WASM).
    2. Medir tamanho real do `.wasm` (`opt-level = "s"`, `lto = true`, `panic = "abort"`, `strip = "symbols"`).
    3. Testar reprodução real do `.m4a` estéreo (`96`/`64`/`48 kbps`) no iPhone/Safari antigo, Chrome e Firefox.
    4. *(Opcional futuro)* adicionar WebCodecs `AudioEncoder` + `mediabunny` como fast-path quando `isConfigSupported` for `true`, mantendo `aac_encoder.wasm` como fallback universal.

### D7. Catálogo em PostgreSQL com SQLx
- Pool `sqlx::PgPool`; migrations em `apps/api/migrations/` (`sqlx migrate`), rodadas no deploy e no dev.
- Tabelas iniciais: `songs`, `presentations`, `presentation_songs` (N:N), `song_files` (só `storage_key` e metadados), `pending_uploads`, `cron_runs`. O esquema exato nasce do que `application/catalog/` e `domain/catalog/` já modelam.
- Adaptadores Postgres implementam as portas do catálogo e `SongFileCatalog`; Mongo e memória continuam. Seleção por `CATALOG_STORE=postgres|mongo|memory`. Suíte de contrato compartilhada entre adaptadores.
- **Resultado do spike S3 (verificado ao vivo no projeto Supabase `GenovaIA`, `tqfpkfisxuqnxeifjhna`, Postgres `17.12`, `UTC`, em 2026-12-20):**
  - Extensões disponíveis: `pg_cron` **`1.6.4`** (não instalada → `CREATE EXTENSION IF NOT EXISTS pg_cron;`), `pg_net` **`0.20.4`** (não instalada → `CREATE EXTENSION IF NOT EXISTS pg_net;`). Já instaladas: **`supabase_vault` `0.3.2`**, `pgcrypto` `1.3`, `uuid-ossp` `1.1`, `pg_stat_statements` `1.11`.
  - **Pegadinhas obrigatórias para a implementação:**
    1. **Porta `5432` (Session Pooler), nunca `6543` (Transaction Pooler):** na porta `6543` o SQLx falha com `prepared statement "_sqlx_stmt_..." already exists`. User no pooler: `postgres.<project_ref>`. Na porta `5432`, prepared statements funcionam normalmente.
    2. **Limite de conexões em serverless:** usar `.max_connections(2)` e `.acquire_timeout(Duration::from_secs(5))` para não esgotar o limite do Session Pooler no plano Free (~15 conexões) com múltiplas instâncias Vercel.
    3. **Build Vercel sem banco:** **não** usar `sqlx::query!` sem cache offline (`.sqlx/`). Preferir `sqlx::query` / `query_as` em runtime (verificado pelos testes de integração com Testcontainers) ou commitar `cargo sqlx prepare`.
    4. **RLS obrigatório no Supabase:** habilitar `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` em todas as tabelas em `public` sem criar policies para `anon`/`authenticated`, bloqueando exposição via PostgREST. O backend Rust (role `postgres`/`service_role`) mantém acesso total.
    5. **Região:** `GenovaIA` está em `us-west-2`, enquanto API Vercel e Blob estão em `iad1` (`us-east-1`). Para evitar `~60–80 ms` extras por query, preferir um projeto Supabase em **`us-east-1`**.
**Por quê SQLx:** migrations versionadas e async nativo, sem ORM.

### D8. Cron
- `pg_cron` agenda; `pg_net` faz `POST` com `Authorization: Bearer CRON_SECRET`.
- Rota A (`/api/cron/heartbeat`) grava `cron_runs.last_run_at`. Rota B (`/api/cron/cleanup`) apaga sessões expiradas (Mongo), músicas na lixeira vencidas há 30 dias (Postgres + objetos), e objetos pendentes há mais de 24 h.
- Comparação do segredo em tempo constante (`subtle`, já nas dependências). Sem cookie. `CRON_SECRET` ausente → 503.
- Rota B é idempotente e continua após falha em um item; o objeto é apagado antes do registro, e falha mantém o registro.
- **Pegadinhas do spike S3 (`pg_cron` + `pg_net`):**
  1. **Segredo no Vault:** **nunca** hardcodar `CRON_SECRET` ou a URL da API em migrations SQL. Armazenar ambos no **`supabase_vault`** (`0.3.2`, já instalado) e ler de `vault.decrypted_secrets` dentro do job `cron.schedule(...)`.
  2. **Timezone `UTC`:** o banco roda em `UTC` — agendamento decidido: **`03:00 BRT` = `0 6 * * *` UTC** (diário).
  3. **`pg_net` é assíncrono:** `net.http_post` só enfileira e retorna `request_id`. Para depurar falhas, consultar `cron.job_run_details` e `net._http_response` além de `cron_runs`.
  4. **Anti-pausa do plano Free:** a Rota A (`/api/cron/heartbeat`) gravando `cron_runs` mantém o projeto Supabase ativo e evita pausa após 7 dias sem uso.

### D9. Emulador do Blob
`apps/blob-emulator/` em Node.js + Express, com as mesmas rotas e a mesma regra de expiração e escopo da credencial. Grava em disco. Roda em container (`docker/compose.app.yml`). A API aponta para ele por `FILE_STORE=local` + `BLOB_EMULATOR_URL`. Local: Postgres e Mongo zerados.

### D10. Configuração
Novas envs (nomes sujeitos ao spike): `FILE_STORE`, `CATALOG_STORE`, `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `BLOB_EMULATOR_URL`, `CRON_SECRET`. Falta de env obrigatória derruba a inicialização com mensagem clara. Atualizar `.env.example` (sem ler `.env`) e `Dockerfile.api.vercel`.

### D11. Testes
Unit, Funcional (HTTP em memória), Integração (Testcontainers + emulador) e E2E por use case. O E2E chama `E2E_BASE_URL` (local, banco real de teste ou produção, container subido pelo dono); em produção só toca em dados `e2e-` próprios. Validação conjunta no banco de produção é uma task manual.

## Risks / Trade-offs

- [Vercel Blob sem leitura privada ou sem `Range`] → spike S1 antes de codar; alternativa R2/S3 volta ao usuário.
- [AAC no navegador falha no Safari antigo] → spike S2; escolher o encoder pelo resultado.
- [Session pooler recusa prepared statements] → spike S3; desligar o statement cache.
- [Persistência dividida Mongo + Postgres] → portas e adaptadores, suíte de contrato, testes de integração nos dois.
- [Objeto órfão por upload nunca confirmado] → `pending_uploads` e limpeza na rota B após 24 h.
- [Limite de 4,5 MB corta músicas longas] → redução de bitrate; recusa clara abaixo do piso; piso a definir.
- [Change grande] → grupos de tasks com commit e teste por grupo; spikes primeiro; PR único.
- [Segredos vazados] → só em envs da Vercel e do Supabase; comparação em tempo constante; nunca no front.

## Migration Plan

1. Spikes S1 a S3 e decisão com o dono (Blob, AAC, pooler, piso de bitrate).
2. Migrations do SQLx no Postgres local e nos testes; depois no Supabase de produção (validação conjunta).
3. Deploy da API na Vercel com as envs novas; agendar o `pg_cron`.
4. Sem migração de dados: o catálogo e os arquivos começam do zero em produção; o GridFS e o multipart saem junto.
5. **Rollback:** reverter o deploy da Vercel para a versão anterior. O Postgres novo fica sem uso; os dados antigos no Mongo continuam intactos, por não haver migração.

## Open Questions

- Existe hoje uma rota `DELETE` de arquivo? A confirmar na leitura do código antes da task correspondente.
- Nome final do crate/worker de áudio após a troca de Opus para AAC (sugestão: `crates/aac-wasm/`).
- Validação do protótipo `rusty_aac` `2.3.1` em `wasm32-unknown-unknown` (`--no-default-features`, tamanho do `.wasm`, playback em Safari/iPhone antigo).

**Resolvidas em 2026-12-20:**
- Piso de bitrate do áudio `.m4a` estéreo: **`32 kbps`** (teto `96 kbps`).
- Horário do `pg_cron`: **`03:00 BRT`** (`0 6 * * *` UTC), diário.
- Conexão Supabase: `DATABASE_URL` fornecida pelo dono via `.env` (local) ou env da Vercel (`production`), usando Session Pooler (porta `5432`).
- Spikes S1 (Vercel Blob privado aprovado via `reqwest` + HMAC v13), S2 (`rusty_aac` `2.3.1` recomendado), S3 (Supabase PG 17, `pg_cron`, `pg_net`, `supabase_vault`, RLS, porta `5432`).
