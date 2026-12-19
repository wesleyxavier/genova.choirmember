## Context

**Estado atual (lido no código):**
- `apps/web` é um app Next.js 15 (App Router) com 17 páginas, 23 arquivos `route.ts` (13 ativos e 10 desativados) em `src/app/api/**` e `src/middleware.ts` (Edge) para proteger rotas por papel.
- O servidor segue Clean Architecture em `src/server/` (`domain`, `application`, `infrastructure`, `presentation`, `di`) com repositórios MongoDB, `GridFsFileStore` atrás de `IFileStore` e rate limit de PIN no MongoDB.
- A sessão usa `iron-session` (cookie `choirmember_regente_session`, 7 dias).
- O cliente (`src/client/`) usa i18n próprio, repositórios HTTP, Cache Storage para arquivos offline e Web Worker para o encoder Opus (`/wasm/opus_encoder.wasm`).
- O deploy atual é Fly.io (`fly.toml`, workflow em `.github/workflows`).
- `crates/opus-wasm` (Rust + C) e `worker/` (28 linhas) são crates de WebAssembly fora de qualquer workspace Cargo.

**Restrições:**
- Sem deploy neste change. Só Docker local na porta 3001.
- MongoDB com GridFS atrás de interface. Drive e Dropbox desativados.
- Código em inglês. Arquitetura limpa nos dois projetos.
- O contrato `/api/*` e o visual atual ficam como estão. O `docs/design-system.md` citado no AGENTS.md não existe.
- AGENTS.md: Docker para Java/Kotlin/mobile. Este change usa Rust e Node, e o dev roda tudo por `docker compose`.

**Stakeholders:** regente, corista e dev.

## Goals / Non-Goals

**Goals:**
- SPA/PWA em Vite + React e API Rust Axum num único container, mesma origem.
- Sessão por aparelho no MongoDB, com 15 min de inatividade na web e 30 dias com renovação na PWA.
- Segurança na API: papel, `Origin`, rate limit, idempotência e limites de upload.
- Configuração de URLs e origens só pelo `.env`, sem rebuild do front.
- Paridade funcional com o app atual, comprovada por testes de contrato e pelos 12 specs Playwright.

**Non-Goals:**
- Deploy em nuvem, Cloud Run e Fly.io.
- Portar Google Drive, Dropbox ou o import a partir do Google Drive.
- Mudar banco, storage, design ou contrato funcional.
- Compilar `crates/opus-wasm` ou `worker/` no build do container.
- `vite dev` com proxy para a API local.
- Login individual por corista. O `CORALISTA_*` compartilhado vale para desenvolvimento e testes.

## Decisions

### D1. Estrutura do repositório e workspace Cargo
`Cargo.toml` na raiz com `members = ["apps/api"]` e `exclude = ["crates/opus-wasm", "worker"]`. O `.wasm` pronto fica em `apps/web/public/wasm/`.
**Por quê:** os crates WASM têm `build.rs` e `cdylib` para `wasm32`, e misturá-los quebra `cargo build -p api`.
**Alternativa:** incluí-los no workspace. Rejeitada: o build da API passaria a exigir `clang` e `libopus` fonte.

### D2. API em arquitetura limpa
`apps/api/src/{domain,application,infrastructure,presentation,di}`. `domain` não depende de `axum`, `mongodb` nem I/O. `application` define traits (`SongRepository`, `PresentationRepository`, `ChoirRepository`, `NoticeRepository`, `ImportJobRepository`, `SessionRepository`, `RateLimitStore`, `IdempotencyStore`, `IFileStore`, `Clock`). `infrastructure` implementa com MongoDB e GridFS. `presentation` tem handlers, extractors e erros. `di` monta o `AppState` (`Arc` dos serviços) injetado por Axum `State`.
**Por quê:** reproduz a estrutura do `src/server/` atual, o que facilita o porte rota a rota.
**Alternativa:** módulos por feature sem camadas. Rejeitada: você pediu arquitetura limpa.

### D3. Sessão opaca no MongoDB
O cookie `coral_session` leva um identificador aleatório (256 bits). O MongoDB guarda `HMAC-SHA256(id, SESSION_SECRET)` com `role`, `mode`, `email`, `client_mode`, `device_id`, `last_activity_at`, `expires_at`. O índice único é `(email, device_id)`. O índice TTL em `expires_at` limpa as sessões.
**Regras no código** (`application/session`, com `Clock` injetável):
- `web`: expira com mais de 15 min desde `last_activity_at`.
- `pwa_standalone`: `expires_at` = login + 30 d. Se `expires_at - now <= 5 d`, renova para `now + 30 d`, de forma atômica (`find_one_and_update` com filtro pela janela), para que chamadas simultâneas renovem uma vez.
- Teto por conta: `MAX_SESSIONS_PER_ACCOUNT` (padrão 20), revogando a menos recente.
**Por quê:** sessão revogável e com `last_activity_at` não cabe em cookie selado. O HMAC protege contra vazamento do banco.
**Alternativas:** JWT sem estado (não revoga, nem controla inatividade). Portar `iron-session` para Rust (descartado: código descartável).

### D4. Extractor de sessão e papel
`presentation/extractors` expõe `AuthenticatedSession` e `RequireConductor`. O extractor lê o cookie, busca a sessão, aplica D3, atualiza `last_activity_at` e devolve `401` ou `403`. Todo handler de regente declara `RequireConductor` na assinatura, então esquecer a proteção vira erro de compilação, e não bug em produção.
O extractor também expira `choirmember_regente_session` quando presente.

### D5. Camada de segurança HTTP (tower)
Em ordem: limite de corpo por rota, validação de `Origin`/`Referer` para métodos que mudam estado (contra `APP_URL` e `CORS_ALLOWED_ORIGINS`), CORS por allowlist (`tower_http::cors`, vazio por padrão, sem `*` com credencial), cabeçalhos de segurança (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, CSP com `'wasm-unsafe-eval'` para o encoder, HSTS quando `APP_URL` é `https`) e mapeamento de erro sem vazar detalhe.
Entradas JSON usam `serde` com tipos fortes e `deny_unknown_fields`, e um validador rejeita chaves iniciadas por `$` ou com `.` onde o esquema espera texto.
**Por quê:** CORS não é controle de acesso, então a validação de `Origin` é o controle real contra CSRF, junto com `SameSite=Lax`.

### D6. Rate limit por `(IP, e-mail)` no MongoDB
`RateLimitStore` guarda tentativas por chave `(IP, e-mail)` com TTL. 5 falhas bloqueiam o par por 1 min. Comparação de senha em tempo constante (`subtle`), sobre o hash SHA-256.
**Por quê:** a conta de corista é compartilhada, então um limite só por e-mail bloquearia todos, e só por IP bloquearia a rede do coral.
**Risco aceito:** atacante com muitos IPs ainda tenta senhas. Mitigação: senha longa em produção.

### D7. Idempotência
`IdempotencyStore` grava `(userId, rota, chave)` → hash do corpo e resposta, com TTL de 24 h e índice único. Um middleware nas rotas `POST` de criação executa na ordem: insere a chave em estado `in_progress` (o índice único garante um vencedor), executa o handler, grava a resposta. A repetição devolve a resposta gravada. Corpo diferente gera `422`. Concorrência com a chave em `in_progress` gera `409`.
**Alternativa:** idempotência só por chave natural (por exemplo, título único). Rejeitada: upload e import não têm chave natural.

### D8. Arquivos no GridFS atrás de `IFileStore`
O trait expõe `put`, `open(key, range)` e `delete`, e `usage()`. A implementação usa GridFS do driver oficial. Streaming com `Range` por `tokio_util::io::ReaderStream`, e `ServeFile`-like manual para `206` e `416`. A chave é validada como 24 hex.
**Por quê:** mantém a troca de storage (bucket, `BLOB`, `bytea`) como decisão de `infrastructure`.

### D9. Servidor único
`Router`: `/api/*` com todos os handlers e fallback JSON `404`. `GET /config.json` monta `{ apiBaseUrl, defaultCoralSlug }` a partir do ambiente (sem segredo). Todo o resto usa `ServeDir("dist")` com `fallback` para `index.html`, exceto caminhos com extensão ou `/assets`, que devolvem `404` se faltarem. `.wasm` sai com `application/wasm`.
**Por quê:** uma origem, um cookie, nenhum CORS no caso padrão.

### D10. Frontend Vite
- Vite + `@vitejs/plugin-react`, React Router com as 17 rotas atuais e o guard como componente de rota (UX).
- `vite-plugin-pwa` em modo `injectManifest`, reaproveitando o `sw.ts` atual (Serwist `serwist` sem `@serwist/next`). Manifest estático. Precache da casca. `/api/*` em `NetworkOnly`.
- Fontes por `@font-face` locais. `next/font` sai.
- `next/link` e `next/navigation` viram `react-router`. O `layout.tsx` vira `main.tsx` + `AppProviders`.
- A URL da API e o slug padrão vêm de `/config.json` na inicialização (e não de `import.meta.env`), assim mudar o `.env` basta.
- `src/client/**` e `src/shared/**` migram para as camadas do front em arquitetura limpa (`domain`, `application`, `infrastructure`, `presentation`, `di`), com nomes em inglês e Atomic Design preservado.

### D11. Web Workers
`session.worker.ts` recebe `userAction`, chama `GET /api/auth/session` e responde `ok`, `renewed` ou `expired`. Guarda `lastSuccessfulValidationAt` e, passadas 2 h sem validar, marca `pendingLogout` no IndexedDB. O `opus-encoder.worker.ts` atual muda só de pasta. Os dois ficam em `apps/web/src/infrastructure/workers/`. O `device_id` e o `client_mode` ficam em `infrastructure/session/`.

### D12. Testes
- **Rust:** `cargo test` com unit (fakes e `Clock` falso), funcional via `tower::ServiceExt::oneshot` e integração com `testcontainers` + MongoDB real.
- **Front:** Vitest + jsdom, migrando os specs atuais.
- **E2E:** Playwright contra `http://localhost:3001`, com capturas desktop e mobile (regra do `config.yaml`) e teste de relógio para os 15 min e os 5 dias.
- **E2E em paralelo (requisito herdado do `AGENTS.md`):** o Next já rodava os specs em paralelo (`run-e2e.mjs`, `E2E_WORKERS`, `E2E_BASE_PORT`, `E2E_SKIP_BUILD`, `TEST_PARALLEL_INDEX`) e isso continua. Desenho: um único container `mongo:7` via Testcontainers, um banco por worker (`choirmember_e2e_w{N}`) e uma instância da API Axum por worker, em `E2E_BASE_PORT + N`, apontando para o banco dele. Só o nome do banco não isola, porque a API lê um único banco por instância. O rate limit e as sessões ficam no banco do worker. Cobertura mínima de 80% dos casos de uso.
  - **Estado atual (provisório):** `playwright.docker.config.ts` roda com `workers: 1` contra a stack do Docker (`docker/compose.e2e.yml`, Mongo em `127.0.0.1:27018`, banco `choirmember_e2e`). O paralelo entra na tarefa 14.2.
- **Contrato:** cada rota portada ganha um teste que compara status e formato com o app Next.js atual, antes de removê-lo.

### D13. Container
`Dockerfile` com 3 estágios: `web-builder` (`node:22-alpine`, `npm ci`, `vite build`), `api-builder` (`rust`, `cargo build --release -p api`) e runtime (`debian:bookworm-slim` com `ca-certificates`, `./api` e `./dist`). O `.wasm` vem de `apps/web/public/wasm/`, versionado. `.dockerignore` exclui `target/`, `node_modules/`, `.env*`. `docker-compose.yml` sobe `mongo:7` e o app em `3001:8080`.
**Por quê:** o estágio de WASM do rascunho original precisava de `libopus` e `wasm32`, e o `.wasm` pronto elimina isso.

## Risks / Trade-offs

- **Reescrita grande (13 rotas ativas, 7 repositórios)** → portar por grupo de rotas com teste de contrato e manter o app Next.js até a paridade. Remover o Next só no último grupo.
- **Documentos do MongoDB com formato desconhecido** → ler os 7 repositórios TypeScript antes de modelar as `struct`s Rust. Os nomes dos campos precisam bater para o banco atual continuar válido.
- **`device_id` é declarado pelo cliente** → serve para organizar sessões, não como controle de segurança. O teto `MAX_SESSIONS_PER_ACCOUNT` limita o abuso.
- **Rate limit `(IP, e-mail)` não cobre ataque distribuído** → senha longa e, depois, contas individuais para corista.
- **Atrás de proxy, o IP real** → o rate limit precisa de `X-Forwarded-For` confiável. Sem proxy no Docker local, usa o IP do socket. Documentar.
- **CSP com `'wasm-unsafe-eval'`** → necessário para instanciar o encoder. Restrito ao escopo da página.
- **Cutover derruba todas as sessões** → aceito. Todos fazem novo login uma vez.
- **PWA instalada pode manter o service worker antigo** → versionar o SW e forçar `skipWaiting` e `clientsClaim` no primeiro carregamento novo.
- **Perda do SSR e de `next/font` pode causar piscar de fonte** → `font-display: swap` e pré-carga das duas fontes.

## Migration Plan

1. Criar a branch e o worktree (`## 0. Branch` do `tasks.md`).
2. Criar `apps/api` e `Cargo.toml`. Subir a API com `/api/health` e `/config.json`, ligada ao MongoDB.
3. Portar auth, sessão, rate limit e extractors (UC-01 a UC-05). Em seguida, os grupos `songs`, `presentations`, `choir`, `notices`, `files`, `storage`, `import`, `trash`. Cada grupo com testes unit, funcional e integração.
4. Criar o front Vite em paralelo e migrar rotas, providers, i18n, fontes, PWA e workers.
5. Trocar o `Dockerfile` e o `docker-compose.yml`. Validar em `localhost:3001`.
6. Rodar Vitest, `cargo test` e Playwright (desktop e mobile).
7. Remover `next`, `@serwist/next`, `iron-session`, `src/app/api`, `src/server`, `middleware.ts`, `fly.toml` e o workflow Fly.io. Atualizar `README.md` e `AGENTS.md`.

**Rollback:** o código do Next.js fica na branch até o merge. Como não há deploy, reverter é descartar a branch, e o banco não muda de formato.

## Open Questions

- **`/api/import/google-drive`:** remover ou portar? Fora do escopo até a decisão.
- **Formato dos documentos MongoDB:** não li os 7 repositórios nem os índices existentes. A fase de implementação começa por mapeá-los.
- **GridFS no driver Rust:** a versão do `mongodb` a usar precisa ter suporte a GridFS e streaming. Não verifiquei.
- **Como o import roda hoje:** o cliente usa `run-import-job.usecase` e staging em IndexedDB, e o servidor tem `mongodb-import-job.repository`. Não li o fluxo completo para saber o que migra para a API.
- **`MAX_SESSIONS_PER_ACCOUNT`:** o padrão 20 foi escolha minha, não sua.
- **`docs/design-system.md`** não existe. Quem fornece o documento ou ele sai das referências?
- **Cobertura mínima:** o AGENTS.md pede 80% dos casos de uso em E2E. Como medir para as rotas em Rust?
