## Why

O app roda front e back no mesmo projeto Next.js 15. O deploy exige um runtime Node completo, e o backend em TypeScript depende de `next/server`, `next/headers` e do `middleware.ts`. A sessão atual (`iron-session`) não distingue web de PWA instalada e não expira por inatividade. Migrar para uma SPA Vite e uma API Rust Axum em um único container reduz o runtime, separa as responsabilidades em arquitetura limpa e permite a regra de sessão nova.

## What Changes

- **Frontend:** `apps/web` deixa de ser Next.js e vira SPA/PWA em Vite + React (React Router, `vite-plugin-pwa`, fontes e manifest estáticos), em arquitetura limpa (`domain`, `application`, `infrastructure`, `presentation`, `di`).
- **Backend:** `src/server/` e `src/middleware.ts` são reescritos em Rust no crate `apps/api` (Axum), em arquitetura limpa, com `AppState` como composição (`di`). As 13 rotas ativas (23 arquivos `route.ts`, 10 desativados) mantêm o contrato `/api/*`.
- **Servidor único:** o Axum serve `/api/*` e o `dist/` estático, com fallback SPA. Mesma origem por padrão. CORS só por allowlist em `CORS_ALLOWED_ORIGINS`.
- **Dados:** MongoDB e GridFS atrás de `IFileStore`. Google Drive e Dropbox continuam desativados e não são portados.
- **Sessão (nova):** sessões no MongoDB com `client_mode` (`web` ou `pwa_standalone`), `last_activity_at` e `expires_at`, em cookie novo `coral_session`.
  - Web: expira com 15 min de inatividade.
  - PWA standalone: 30 dias, com renovação por mais 30 dias quando a ação do usuário ocorre com 5 dias ou menos para expirar.
  - `session.worker.ts` (Web Worker) valida e é acionado por ação do usuário. O Axum decide no servidor.
- **Autorização:** extractor Axum valida sessão e papel. Corista em endpoint de regente recebe **403**. O guard do React Router é só UX.
- **Login do corista:** credenciais `CORALISTA_EMAIL` e `CORALISTA_PIN`, no mesmo fluxo e com o mesmo rate limit do regente.
- **Workspace Cargo:** raiz com `members = ["apps/api"]` e `exclude = ["crates/opus-wasm", "worker"]`. O `.wasm` pronto fica em `apps/web/public/wasm/`. Os Web Workers TypeScript ficam em `apps/web/src/infrastructure/workers/`.
- **Container:** Dockerfile multi-stage (web → api → runtime) e `docker-compose.yml` publicando na porta 3001. `.env` e `.env.example` ficam na raiz. O `NEXT_PUBLIC_*` vira `VITE_*` quando necessário.
- **Testes:** Vitest no front, `cargo test` na API e Playwright. O contrato `/api/*` atual vale como especificação.
- **Ambiente:** `APP_URL`, `CORS_ALLOWED_ORIGINS` e `SESSION_SECRET` no `.env` da raiz. A API falha ao subir sem `SESSION_SECRET` válido. O front lê a URL de `/config.json`, então mudar a URL não exige rebuild.
- **Segurança e idempotência:** validação de `Origin`, rate limit por IP e e-mail, tipagem contra injeção NoSQL, limites de upload, cabeçalhos de segurança e `Idempotency-Key` nos `POST` que criam dado.
- **Código 100% em inglês.**
- **BREAKING:** o cookie `iron-session` deixa de ser aceito. Todos fazem novo login uma vez. O cookie antigo expira no primeiro 401.
- **BREAKING:** `next`, `@serwist/next`, `iron-session`, Fly.io (`fly.toml` e workflow de deploy) e o Dockerfile de Next são removidos.

## Capabilities

### New Capabilities
- `web-spa-pwa`: SPA/PWA em Vite + React com React Router, guard de UX por papel, service worker, manifest, fontes locais, i18n e Web Workers consumindo `.wasm` pronto.
- `api-axum-clean-architecture`: API Rust Axum em arquitetura limpa que preserva o contrato `/api/*`, o acesso a arquivos com `Range` 206 e 416 e o acesso ao MongoDB e GridFS por interfaces.
- `session-lifecycle`: sessão no MongoDB com `client_mode`, expiração de 15 min de inatividade na web, 30 dias com renovação na PWA standalone, cookie `coral_session` e `session.worker.ts`.
- `api-security-and-idempotency`: validação de `Origin`, CORS por allowlist do ambiente, idempotência com `Idempotency-Key`, proteção contra força bruta, injeção NoSQL e upload malicioso, cabeçalhos de segurança e erros sem vazamento.
- `container-packaging`: Cargo workspace com exclusões, Dockerfile multi-stage, servidor único com `ServeDir` e fallback SPA, e `docker-compose` na porta 3001.

### Modified Capabilities
- `acesso-e-seguranca`: o acesso passa a exigir login com e-mail e PIN para regente e corista, com validação de sessão e papel no servidor (403 para corista em endpoint de regente), no lugar da entrada direta com alternância de papel por variável de ambiente.

## Impact

- **Código removido ou reescrito:** `apps/web/src/app/api/**` (23 arquivos `route.ts`), `apps/web/src/server/**`, `apps/web/src/middleware.ts`, `apps/web/next.config.ts`, `apps/web/src/app/layout.tsx`, `manifest.ts` e `sw.ts`.
- **Código movido:** `apps/web/src/client/**` e `src/shared/**` para a estrutura do Vite. Imports de `next/link`, `next/navigation` e `next/font/local` (87 arquivos tocados, 17 páginas) são trocados.
- **Novo código:** `apps/api/**` (Rust), `Cargo.toml` e `Cargo.lock` na raiz, `session.worker.ts` e `vite.config.ts`.
- **Infra:** `Dockerfile` e `docker-compose.yml` novos. `fly.toml` e `.github/workflows` de deploy no Fly.io são removidos.
- **Dependências:** saem `next`, `@serwist/next`, `iron-session` e `mongodb` (Node). Entram `vite`, `@vitejs/plugin-react`, `react-router`, `vite-plugin-pwa`, `axum`, `tokio`, `mongodb` (Rust) e `tower-http`.
- **Documentação:** `README.md` e `AGENTS.md` (comandos, stack e regras) mudam. O AGENTS.md ainda cita Supabase e Fly.io.
- **Pendência herdada do concept:** o destino de `/api/import/google-drive` (remover ou portar) não foi decidido e fica fora do escopo até decisão.
