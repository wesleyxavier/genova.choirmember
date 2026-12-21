# ⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO

**NUNCA dê `commit`, `push` ou `PR` sem autorização explícita do usuário.**
**NUNCA implemente código ser criar fluxo do spec.**
**NUNCA decida por conta própria, sempre pergunte se nbão houve decisão explicita da minha parte antes de implementar, mesmo que seja para corrigir um erro ou falha de entendimento meu.**
**Usar frases semelhantes a esta `Aprova tasks.md para iniciar a implementação?` viola minha autoridade se usar isto para bolar e já iniciar a implementação.**

## Delegation Rule (For Parent Agent)

Always pass the absolute path of the current repository in `workspace_path` when calling `delegate_local_executor or agent-minimal-executor`.

Sempre que for executar em um workspace filho, use um subagente para delegar a execução, passando o caminho absoluto do repositório atual em `workspace_path`. Isso garante que o subagente tenha contexto completo do ambiente e das dependências necessárias para a execução correta das tarefas
usando no gemini o comando `agent-minimal-executor`, já no claude use `delegate_local_executor` com sonnet 5.5 effort medium.

## Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA

> Documentação para humanos: [README.md](README.md) · PRD: [docs/PRD.md](docs/PRD.md) · Design System: [docs/design-system.md](docs/design-system.md) · Telas de referência: [docs/design/](docs/design/).
> Campos "A definir" devem ser preenchidos pelo dono do projeto. Não invente valores.

## Propósito

PWA que reúne, por música, partitura em PDF e áudios por naipe do coral da IPB do Jardim Alvorada, para estudar ouvindo e lendo na mesma tela (substitui WhatsApp e Google Drive).

## Decisão vigente (2026-12-20)

Esta seção prevalece sobre menções anteriores a MongoDB GridFS, Opus, Next.js, Google Drive ou Dropbox. Change: `openspec/changes/direct-blob-upload-and-postgres-catalog/`.

- **Frontend:** Vite + React 19 + Tailwind CSS + `vite-plugin-pwa` (Serwist `injectManifest`) + PDF.js + **AAC-LC `.m4a` WASM** (`crates/aac-wasm/` → `apps/web/public/wasm/aac_encoder.wasm`, `rusty_aac` `2.3.1`, 223 KB, estéreo `32–96 kbps`, zero C/FFI).
- **Backend:** API Rust/Axum (`apps/api/`) rodando no runtime nativo `vercel_runtime` v2 (`api/axum.rs`) na Vercel e via `src/main.rs` (`api-local`) no Docker/dev local.
- **Persistência dividida:**
  - **PostgreSQL (Supabase, Session Pooler porta `5432`):** catálogo (`choirs`, `notices`, `presentations`, `presentation_songs`, `songs`, `song_files` apenas com `storage_key`/metadados, `pending_uploads`, `cron_runs`), com **SQLx** runtime queries e migrations em `apps/api/migrations/` (RLS habilitado em todas as tabelas sem policies `anon`/`authenticated`).
  - **MongoDB:** sessões, rate limit, idempotência (e legado `CATALOG_STORE=mongo` se explicitado).
- **Arquivos (upload/download direto):** **Vercel Blob privado** (`BlobFileStore` em Rust via protocolo v13 `POST /signed-token`, HMAC-SHA256 local, `GET /api/blob?url=`, `POST /api/blob/delete`). A API nunca recebe nem transmite bytes de PDF/áudio. Limite único de **4,5 MiB** (`4.718.592` bytes) para PDF e áudio `.m4a` (`audio/mp4`).
  - **Dev local:** emulador Express em `apps/blob-emulator/` (`FILE_STORE=local`, `BLOB_EMULATOR_URL=http://localhost:4010`).
- **Cron de manutenção:** `pg_cron` + `pg_net` (agendado às `03:00 BRT` / `0 6 * * *` UTC, segredos no `supabase_vault`) chama `POST /api/cron/heartbeat` (grava `cron_runs`) e `POST /api/cron/cleanup` (limpa sessões expiradas, lixeira vencida de 30 dias e uploads pendentes órfãos > 24 h) com `Authorization: Bearer <CRON_SECRET>` em tempo constante (`subtle`, isento do `origin_guard`).
- **Cache de leitura:** as telas leem pelo IndexedDB primeiro e revalidam em segundo plano (SWR). Snapshot por consulta no store `snapshots` (`choirmember_db_v1`, versão 2), chave `<visão>:<recurso>:<parâmetros>`, TTL de **30 s**, `cache: "no-store"` em toda revalidação, barra fina `RefreshBar` e alerta `UpdatedAlert`. Logout e sessão expirada **não** apagam o cache. Gravações confirmadas atualizam o snapshot sem `GET` (`publishCatalogChange`). Leitura nova passa por `useCatalog`/`LoadCatalogUseCase`; nunca use `fetch` direto para listas. Change: `openspec/changes/swr-indexeddb-cache/`.
- **Login social opcional (Appwrite Google OAuth):** quando `APPWRITE_ENDPOINT` e `APPWRITE_PROJECT_ID` estão definidos (`GET /config.json` → `socialAuth`), `/entrar` exibe login Google via `createOAuth2Token` → `/entrar/callback` → `POST /api/auth/social` (JWT validado em `{endpoint}/account` sem API Key) trocado por `coral_session`. Allowlist em `/gerenciar/membros` (`GET/POST/PATCH/DELETE /api/members*`, sempre `no-store`, com bootstrap via `REGENTE_EMAIL` e proteção do último regente). Keepalive opcional `appwrite_keepalive` (`96h`) roda em `POST /api/cron/heartbeat` (`APPWRITE_KEEPALIVE_API_KEY`). Change: `openspec/changes/social-login-appwrite/`.
- Google Drive e Dropbox: desativados.

## Stack e Arquitetura de Pastas

- **PWA (`apps/web/`):** Vite + React + Tailwind CSS + Serwist + PDF.js + `aac_encoder.wasm`
- **API (`apps/api/`):** Rust + Axum + SQLx (`migrations/`) + MongoDB + Vercel Blob v13 (`BlobFileStore`)
- **Emulador local (`apps/blob-emulator/`):** Node.js + Express (`node:test`)
- **Encoder WASM (`crates/aac-wasm/`):** `rusty_aac` `2.3.1` + muxer ISO-BMFF puro em Rust (`apps/web/public/wasm/aac_encoder.wasm`)
- **Testes:** `cargo test -p api` (unit, funcional e integração Testcontainers `postgres:17-alpine`), `npm run test` em `apps/web/` (Vitest), `node --test src/server.test.js` em `apps/blob-emulator/`, e Playwright E2E (`apps/web/e2e/direct-blob-api.spec.ts` com `E2E_BASE_URL` e prefixo `e2e-`).

## Comandos

| Ação | Comando |
| ---- | ------- |
| Build | `pnpm --filter web build` |
| Testes unitários | `pnpm --filter web test` |
| Testes E2E | `pnpm --filter web test:e2e` (runner paralelo `run-e2e.mjs` + Testcontainers `mongo:7`) |
| Banco local (Docker) | `docker compose up -d mongo` |
| Executar | `pnpm --filter web dev` |

## Regras de operação

1. **Regra Zero:** nunca presuma. Requisito ambíguo vira pergunta curta ao usuário.
2. **Autorização:** nunca `commit`, `push` ou criar PR sem "sim" explícito do usuário na conversa.
3. **Nunca sobrescreva** arquivo existente sem perguntar.
4. **Docker (Dev 100% Offline):** o MongoDB roda localmente em container Docker (sem dependência de cloud em dev).
5. **graphify:** com `graphify-out/graph.json` presente, consulte `graphify query "<pergunta>"` antes de varrer arquivos. Após alterar código, rode `graphify update .`.
6. **Qualidade & E2E:** toda feature da Etapa 1 deve possuir testes E2E cobrindo no mínimo **80% dos casos de uso**.

## Fluxo de especificação

OpenSpec (`openspec/`):

1. Proposta: `/openspec-propose` -> revisão e aprovação do usuário
2. Implementação: `/openspec-apply-change` task-by-task (com `## 0. Branch`, commits intermediários, testes E2E >= 80%, README, PR)
3. Encerramento: `/openspec-archive-change` -> merge -> cleanup

## Convenções

- Commits no formato Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- **Código 100% em inglês:** nomes de arquivos, classes, interfaces, métodos, DTOs, serviços, hooks e variáveis devem ser escritos em inglês (Clean Architecture + DIP em `src/client/`, `src/server/` e `src/shared/`).
- **Internacionalização (i18n) obrigatória:** toda interface deve suportar 3 idiomas (`pt-BR`, `en-US`, `es-ES`) via `apps/web/src/client/i18n/` (`useI18n`), com seletor compacto (`PT | EN | ES`) no menu do avatar, dentro do cabeçalho e zero strings hardcoded na UI.
- **Componentização Atômica React:** componentes de apresentação devem seguir Atomic Design (`atoms/`, `molecules/`, `organisms/`) em `apps/web/src/client/presentation/components/`, evitando telas monolíticas.
- Textos padrão da interface seguem o **Estilo B** em [docs/PRD.md](docs/PRD.md) (Inter + verde `#2F7D5B` / `#1F6B4A`, sem âmbar/laranja). Usar sempre "Treinar", nunca "Jogar".
- Confirmações devem usar o modal do sistema (`openConfirmDialog` / `ConfirmDialogHost`); nunca usar `window.confirm`, `window.alert` ou `window.prompt`.
- Toda música nasce sempre avulsa na Biblioteca (`presentationId: ""`), com vínculos N:N via `presentation.songs[]`; o naipe escolhido pelo coralista apenas destaca faixas sem bloquear outros naipes ou PDFs.

## Restrições

- Link da música é permanente (trocar PDF/áudio cria novo registro em `arquivos`, URL da música não muda).
- Código do coral armazenado apenas como hash; trocar código invalida sessões anônimas anteriores.
- Arquivos no Vercel Blob privado (local via `apps/blob-emulator/`), com upload direto (`POST /api/songs/{id}/files/authorize` → `PUT` → `POST /api/songs/{id}/files/confirm`), download por URL assinada (`GET /api/files/{key}/url`) e exclusão (`DELETE /api/songs/{id}/files/{fileId}`).
- Áudio convertido no navegador via Rust/WASM (`crates/aac-wasm/` → `apps/web/public/wasm/aac_encoder.wasm`) para AAC-LC `.m4a` (`audio/mp4`) estéreo entre `32 kbps` e `96 kbps` (nunca mono); PDF e áudio com limite único de **4,5 MB** (`4.718.592` bytes); barra de armazenamento de 300 MB.
- Lixeira com retenção de 30 dias (`deleteAt`). Músicas vencidas, sessões expiradas e uploads pendentes órfãos (> 24 h) são apagados pelo cron de manutenção (`POST /api/cron/heartbeat` — com keepalive opcional `appwrite_keepalive` a cada `96h` — e `POST /api/cron/cleanup` com `CRON_SECRET`).
- Allowlist de login social (`/api/members*`) nunca usa cache IndexedDB e nunca permite remover ou rebaixar o último regente efetivo (`REGENTE_EMAIL` protegido como bootstrap).
- Nunca commitar `.env`, `.env.local`, `REGENTE_PIN`, `SESSION_SECRET` ou outra credencial.
