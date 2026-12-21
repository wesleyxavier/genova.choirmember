# Tasks

> Regras: nunca rodar `git commit`, `git push` ou criar PR sem "sim" explícito do usuário na conversa. Nenhum agente lê `.env`. Os testes de cada grupo rodam na sessão atual e precisam passar antes do commit do grupo. Atualizar a documentação no mesmo grupo que muda o comportamento.

## 0. Branch

- [ ] 0.1 **Criar worktree `feature/direct-blob-upload-and-postgres-catalog` a partir de `develop`** (skill `openspec-worktree`)
  - **Comando:** `git fetch origin && git worktree add worktrees/feature-direct-blob-upload-and-postgres-catalog -b feature/direct-blob-upload-and-postgres-catalog origin/develop`
  - **Done:** `git worktree list` mostra o worktree e `git branch --show-current` dentro dele mostra `feature/direct-blob-upload-and-postgres-catalog`.

---

## 1. Spikes e decisões (sem código de produto)

- [x] 1.1 **S1: Vercel Blob** — verificar na documentação oficial e com um store de teste: token de cliente (formato e escopo), leitura privada com URL assinada, `Range` 206, limites do plano Hobby.
  - **Done:** nota em `design.md` (seção Decisions, D5) com o resultado. Se o Blob não atender, parar e perguntar ao usuário.
- [x] 1.2 **S2: Encoder AAC no navegador** — comparar WebCodecs `AudioEncoder` (`mp4a.40.2`), ffmpeg.wasm e encoder AAC em Rust/WASM; testar em Chrome e Safari (incluindo versão antiga de iPhone, com o usuário).
  - **Done:** nota em `design.md` (D6) com a escolha, o suporte e o nome final do crate/worker.
- [x] 1.3 **S3: Supabase** — verificar `pg_cron`, `pg_net`, session pooler e prepared statements do SQLx no plano do usuário.
  - **Done:** nota em `design.md` (D7 e D8) com o resultado e a configuração do SQLx (statement cache).
- [x] 1.4 **Definir com o dono o piso de bitrate do áudio e o horário do `pg_cron`.**
  - **Done:** valores gravados em `specs/audio-m4a-encoding/spec.md` e `specs/scheduled-maintenance/spec.md`.
- [ ] 1.5 **Atualizar a documentação dos spikes:** registrar as decisões em `README.md` (seção Arquitetura) e em `AGENTS.md` (decisão vigente).
  - **Done:** `git diff` mostra a decisão registrada nos dois arquivos.
- [ ] 1.6 **Commit + push do grupo 1** (pedir autorização explícita antes)
  - **Comando:** `git add openspec README.md AGENTS.md && git commit -m "docs: record spike decisions for direct blob upload" && git push -u origin feature/direct-blob-upload-and-postgres-catalog`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 2. Domínio e aplicação de arquivos (Rust, sem infraestrutura)

- [ ] 2.1 **Reduzir `MAX_FILE_BYTES` para 4,5 MiB em `apps/api/src/domain/files.rs`** e ajustar a mensagem `TooLarge` em `application/file_service.rs`.
  - **Contexto:** D4. **Done:** testes de `domain::files` passam com o novo limite.
- [ ] 2.2 **Trocar o MIME de áudio aceito para `audio/mp4` (`.m4a`) em `resolve_mime_type`** e recusar Opus.
  - **Contexto:** D6. **Done:** teste unitário recusa `audio/ogg` e aceita `audio/mp4`.
- [ ] 2.3 **Evoluir a porta `FileStore` em `apps/api/src/application/file_store.rs`** com `issue_upload`, `issue_download`, `stat`, `delete` (remover `put` e `read`), e criar `MemoryFileStore` falso para testes.
  - **Contexto:** D2. **Done:** `cargo build -p api` compila com o falso.
- [ ] 2.4 **Implementar `authorize_upload`, `confirm_upload`, `issue_download` e `delete_file` em `application/file_service.rs`**, reaproveitando `assert_chorister_access`, `FileKind`, `ReplaceMode` e `resolve_duration`.
  - **Contexto:** D1, UC-01, UC-02, UC-04. **Done:** os cenários "Backend Unit" dos UC-01, UC-02 e UC-04 passam (`cargo test -p api file_service`).
- [ ] 2.5 **Atualizar a documentação:** `README.md`, `AGENTS.md` (raiz e do projeto) e `docs/PRD.md` com o limite de 4,5 MB e o fim do limite de 10 MB.
  - **Done:** `rg "10 MB" README.md AGENTS.md docs/PRD.md` não retorna mais o limite de PDF antigo.
- [ ] 2.6 **Executar os testes do grupo:** `cargo test -p api`.
  - **Done:** saída verde na sessão atual.
- [ ] 2.7 **Commit + push do grupo 2** (pedir autorização explícita)
  - **Comando:** `git add apps/api README.md AGENTS.md docs/PRD.md && git commit -m "feat(api): direct upload ports and 4.5 MB limit" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 3. Emulador do Blob (Node.js + Express)

- [ ] 3.1 **Criar `apps/blob-emulator/`** (`package.json`, `src/server.ts` ou `.js`, `Dockerfile`) com: emitir credencial, `PUT` com validação de expiração, escopo (1 chave), tamanho (≤ 4,5 MiB) e MIME, `GET` com `Range` 206, `HEAD`/`stat` e `DELETE`; grava em disco.
  - **Contexto:** D9, UC-08. **Done:** os cenários "Backend Unit" do UC-08 passam (`pnpm --filter blob-emulator test`).
- [ ] 3.2 **Adicionar o serviço do emulador, o Postgres local e o volume zerável em `docker/compose.app.yml` e `docker/compose.e2e.yml`.**
  - **Done:** `docker compose -f docker/compose.app.yml up -d` sobe emulador, Postgres e Mongo.
- [ ] 3.3 **Atualizar `pnpm-workspace.yaml` e `README.md`** (como subir o emulador e rodar o ambiente local zerado) e `.env.example`.
  - **Done:** o README descreve a subida limpa do UC-08 sem credenciais externas.
- [ ] 3.4 **Executar os testes do grupo** (emulador e `docker compose config`).
  - **Done:** verde.
- [ ] 3.5 **Commit + push do grupo 3** (pedir autorização explícita)
  - **Comando:** `git add apps/blob-emulator docker pnpm-workspace.yaml README.md && git commit -m "feat: add blob emulator for local development" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 4. PostgreSQL, SQLx e migrations

- [ ] 4.1 **Adicionar `sqlx` (features `postgres`, `runtime-tokio`, `migrate`, `time`, `uuid`, `json`) em `apps/api/Cargo.toml`** e criar `apps/api/src/infrastructure/postgres/` com o pool e a configuração do statement cache conforme o spike S3.
  - **Contexto:** D7. **Done:** `cargo build -p api` compila.
- [ ] 4.2 **Criar `apps/api/migrations/` com as tabelas `songs`, `presentations`, `presentation_songs`, `song_files`, `pending_uploads` e `cron_runs`**, a partir dos modelos de `domain/catalog/` e `application/catalog/`.
  - **Done:** as migrations aplicam em um Postgres vazio e de novo sem alterar nada (UC-05, integração).
- [ ] 4.3 **Implementar os adaptadores Postgres das portas do catálogo e de `SongFileCatalog`**, com `attach_file` transacional (`replace` `slot` e `same-name`).
  - **Done:** a suíte de contrato compartilhada passa no Postgres (Testcontainers) e no adaptador em memória.
- [ ] 4.4 **Adicionar `CATALOG_STORE`, `DATABASE_URL`, validação em `config.rs` e a seleção em `di/`.**
  - **Done:** `CATALOG_STORE=postgres` sem `DATABASE_URL` não sobe, com a mensagem do UC-05.
- [ ] 4.5 **Garantir que sessões, rate limit e idempotência continuam no Mongo** (teste funcional de login com catálogo Postgres).
  - **Done:** cenário "Backend Funcional" do UC-05 passa.
- [ ] 4.6 **Atualizar a documentação:** `README.md` (migrations, Postgres local), `AGENTS.md` (decisão vigente: catálogo em Postgres, restante no Mongo), `docs/PRD.md` (persistência) e `.env.example`.
  - **Done:** nenhum doc cita o catálogo no Mongo como estado atual.
- [ ] 4.7 **Executar os testes do grupo:** `cargo test -p api` (unit, funcional, integração com Testcontainers).
  - **Done:** verde na sessão atual.
- [ ] 4.8 **Commit + push do grupo 4** (pedir autorização explícita)
  - **Comando:** `git add apps/api README.md AGENTS.md docs && git commit -m "feat(api): postgres catalog with sqlx migrations" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 5. Rotas de arquivos e Blob na API

- [ ] 5.1 **Implementar `BlobFileStore` em `apps/api/src/infrastructure/blob/`** (Vercel Blob em produção; emulador com `FILE_STORE=local` e `BLOB_EMULATOR_URL`).
  - **Contexto:** D2, D5. **Done:** a suíte de contrato da porta passa no emulador.
- [ ] 5.2 **Trocar as rotas em `presentation/handlers/files.rs`:** adicionar `authorize`, `confirm`, `GET /api/files/{key}/url` e `DELETE`; remover o multipart, o `GET` por stream, `upload_body_limit` e o middleware de `Content-Length`.
  - **Contexto:** D3. **Done:** cenários "Backend Funcional" dos UC-01, UC-02 e UC-04 passam.
- [ ] 5.3 **Remover `GridFsFileStore`, `memory_files` antigo e testes de GridFS** (`infrastructure/mongo/gridfs_file_store.rs`, `tests/files_mongo_integration.rs`).
  - **Done:** `rg -i gridfs apps/api` não retorna código de produção.
- [ ] 5.4 **Atualizar `di/files.rs`, `config.rs` (`FILE_STORE`, `BLOB_READ_WRITE_TOKEN`, `BLOB_EMULATOR_URL`) e `Dockerfile.api.vercel`.**
  - **Done:** a API sobe com `FILE_STORE=local` e falha com mensagem clara se faltar o host.
- [ ] 5.5 **Atualizar a documentação:** README (rotas novas e removidas), AGENTS.md (decisão vigente: Blob no lugar do GridFS), `docs/PRD.md` e `.env.example`.
  - **Done:** nenhum doc cita GridFS como estado atual.
- [ ] 5.6 **Executar os testes do grupo:** `cargo test -p api` com Testcontainers e emulador.
  - **Done:** verde na sessão atual, inclusive Backend Integração dos UC-01, UC-02, UC-04 e UC-08.
- [ ] 5.7 **Commit + push do grupo 5** (pedir autorização explícita)
  - **Comando:** `git add apps/api Dockerfile.api.vercel README.md AGENTS.md docs && git commit -m "feat(api): direct blob upload and download routes" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 6. Cron de manutenção

- [ ] 6.1 **Implementar `application/maintenance_service.rs`:** `heartbeat` (grava `cron_runs`) e `cleanup` (sessões expiradas no Mongo, lixeira vencida de 30 dias no Postgres com objetos no Blob, `pending_uploads` com mais de 24 h), idempotente e tolerante a falha por item.
  - **Contexto:** D8, UC-06, UC-07. **Done:** cenários "Backend Unit" dos UC-06 e UC-07 passam.
- [ ] 6.2 **Criar `presentation/handlers/cron.rs` com `POST /api/cron/heartbeat` e `POST /api/cron/cleanup`** e o extrator `CronAuth` (Bearer `CRON_SECRET`, `subtle`, 401/503).
  - **Done:** cenários "Backend Funcional" dos UC-06 e UC-07 passam, inclusive 207 com Mongo fora.
- [ ] 6.3 **Criar a migration/script do `pg_cron` + `pg_net`** (agendamento das 2 rotas com o horário definido na tarefa 1.4) e o script local que chama as rotas.
  - **Done:** o script local roda as duas rotas em sequência; a migration está revisada para o Supabase.
- [ ] 6.4 **Atualizar a documentação:** README (cron, `CRON_SECRET`, script local), AGENTS.md, `docs/PRD.md` (lixeira com retenção de 30 dias agora pelo cron) e `.env.example`.
  - **Done:** a descrição da Lixeira cita o cron.
- [ ] 6.5 **Executar os testes do grupo:** `cargo test -p api` (unit, funcional, integração).
  - **Done:** verde.
- [ ] 6.6 **Commit + push do grupo 6** (pedir autorização explícita)
  - **Comando:** `git add apps/api scripts README.md AGENTS.md docs && git commit -m "feat(api): cron maintenance routes" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 7. Frontend: upload e download diretos e áudio `.m4a`

- [ ] 7.1 **Trocar o upload multipart por autorizar, enviar ao Blob e confirmar** em `apps/web/src/presentation/lib/api-client.ts`, `infrastructure/db/http-song.repository.ts` e `offline-files.client.ts`, com renovação da credencial expirada (uma vez) e `Idempotency-Key`.
  - **Contexto:** UC-01. **Done:** cenários "Frontend Unit" do UC-01 passam (`pnpm --filter web test`).
- [ ] 7.2 **Trocar o download por `GET /api/files/{key}/url`** com renovação da URL expirada e reuso do cache offline do PWA (Serwist) sem nova chamada.
  - **Contexto:** UC-02. **Done:** cenários "Frontend Unit" do UC-02 passam e `runtime-caching.spec.ts` está atualizado.
- [ ] 7.3 **Implementar o encoder AAC `.m4a`** conforme o spike S2, com o planejador de bitrate (`min(96, original, 4,5 MiB × 8 ÷ duração)` e piso) em `infrastructure/audio/` e o worker; substituir `opus-wasm.encoder.ts` e `opus-encoder.worker.ts`; renomear ou trocar `crates/opus-wasm/`.
  - **Contexto:** D6, UC-03. **Done:** cenários "Frontend Unit" do UC-03 passam.
- [ ] 7.4 **Ajustar o limite de 4,5 MB, o `accept` e os textos nos 3 idiomas** em `apps/web/src/i18n/locales/{pt-BR,en-US,es-ES}.ts` e `types.ts`, sem alterar o design das telas.
  - **Done:** as 3 línguas têm as mesmas chaves e não há string fixa na UI.
- [ ] 7.5 **Confirmar a exclusão pelo modal do sistema (`openConfirmDialog`) e ligar à nova rota `DELETE`.**
  - **Contexto:** UC-04. **Done:** cenários "Frontend Unit" do UC-04 passam.
- [ ] 7.6 **Atualizar a documentação:** README, AGENTS.md (raiz e do projeto: áudio `.m4a`, 4,5 MB), `docs/PRD.md` (áudio e limites), `docs/casos-de-uso-e2e-etapa-1.md` (LIB-07, CFG-15 e casos de limite), `docs/hierarquia-coral-jardim-alvorada.md` (qualidade do áudio) e `docs/design-system.md` apenas se algum texto citar Opus.
  - **Done:** `rg -i "opus" README.md AGENTS.md docs` só aparece em histórico/decisão registrada como substituída.
- [ ] 7.7 **Executar os testes do grupo:** `pnpm --filter web test`.
  - **Done:** verde.
- [ ] 7.8 **Commit + push do grupo 7** (pedir autorização explícita)
  - **Comando:** `git add apps/web crates README.md AGENTS.md docs && git commit -m "feat(web): direct blob upload, m4a encoding and url downloads" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 8. E2E de todos os use cases

- [ ] 8.1 **Escrever os E2E de UI (Playwright, desktop e mobile, com screenshots)** para UC-01 a UC-04 contra o emulador local, e conferir que a cobertura passa de 80% dos casos de uso.
  - **Done:** `pnpm --filter web test:e2e` verde com os screenshots gerados.
- [ ] 8.2 **Escrever os E2E de API real (Playwright `APIRequestContext`)** para UC-05 a UC-08, parametrizados por `E2E_BASE_URL`, com dados `e2e-` que se limpam sozinhos e proteção que impede apagar dados sem o prefixo.
  - **Done:** os testes passam no modo local.
- [ ] 8.3 **Rodar o E2E no modo "banco real de teste"** com o container que o usuário sobe (envs corretas).
  - **Done:** verde, com a saída colada na conversa.
- [ ] 8.4 **[MANUAL] Validação conjunta no banco de produção** (UC-05, fluxo 1b): o usuário aplica as envs e roda as migrations; o agente analisa a saída colada.
  - **Checklist:** conexão pelo session pooler; tabelas e `cron_runs` existem; insert e select simples; SQLx sem erro de prepared statement; job do `pg_cron` agendado e gravando `cron_runs`; E2E em modo produção só com dados `e2e-` passa.
  - **Done:** o usuário confirma por escrito que cada item passou.
- [ ] 8.5 **Atualizar `docs/casos-de-uso-e2e-etapa-1.md`** com os casos novos e como rodar cada modo do E2E (`E2E_BASE_URL`, envs, container por caso) no README.
  - **Done:** o README descreve os 3 modos.
- [ ] 8.6 **Commit + push do grupo 8** (pedir autorização explícita)
  - **Comando:** `git add apps/web/e2e docs README.md && git commit -m "test: e2e for direct upload, postgres catalog and cron" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 9. Pré-PR e encerramento

- [ ] 9.1 **Revisar toda a documentação alterada:** `README.md`, `AGENTS.md` (raiz `Genova/` se aplicável e do projeto), `docs/PRD.md`, `docs/casos-de-uso-e2e-etapa-1.md`, `docs/hierarquia-coral-jardim-alvorada.md`, `docs/design-system.md` (se aplicável), `.env.example` e `openspec/config.yaml` (guidance de testes, se mudou).
  - **Done:** nenhum doc contradiz o novo comportamento (Blob, 4,5 MB, `.m4a`, Postgres, cron). O dono lê o diff de docs.
- [ ] 9.2 **Atualizar o MemoryGraph** com as decisões (Blob direto, AAC `.m4a`, catálogo em Postgres, cron) e as soluções de cada spike.
  - **Done:** `memorygraph search --tags "project:genova-choirmember" --match-mode all --limit 10` lista as entradas novas, sem segredos.
- [ ] 9.3 **Rodar `graphify update .`** no repositório.
  - **Done:** `graphify-out/` atualizado e sem erro.
- [ ] 9.4 **Merge de `origin/develop`:** `git fetch origin && git merge origin/develop`, resolver conflitos e rodar todos os testes de novo (`cargo test -p api`, `pnpm --filter web test`, `pnpm --filter web test:e2e`).
  - **Done:** merge limpo e testes verdes na sessão atual.
- [ ] 9.5 **Arquivar a change antes do PR** com `/openspec-archive-change` (sincronizar as specs principais, se o usuário aprovar, e mover para `openspec/changes/archive/`).
  - **Contexto:** `openspec/config.yaml` exige arquivar antes do PR. **Done:** `openspec/changes/archive/2026-12-19-direct-blob-upload-and-postgres-catalog/` existe e `openspec list` não mostra a change ativa.
- [ ] 9.6 **Commit final + push** (pedir autorização explícita)
  - **Comando:** `git add -A && git commit -m "chore: archive direct blob upload change and update docs" && git push`
  - **Done:** `git status` limpo e `git log --oneline -1` mostra o commit.

---

## Final. PR, merge e cleanup

- [ ] Final.1 **Criar o PR `feature/direct-blob-upload-and-postgres-catalog` → `develop`** pelo MCP do GitHub (somente após autorização explícita), com os testes verdes citados na descrição.
  - **Done:** o PR aberto e o link entregue ao usuário.
- [ ] Final.2 **[MANUAL] Revisão e merge do PR pelo usuário.**
  - **Done:** PR mergeado em `develop`.
- [ ] Final.3 **Cleanup:** remover o worktree e a branch local, e fazer `git pull` em `develop`.
  - **Comando:** `git worktree remove worktrees/feature-direct-blob-upload-and-postgres-catalog && git branch -d feature/direct-blob-upload-and-postgres-catalog` (após autorização explícita)
  - **Done:** `git worktree list` não mostra mais o worktree.
