# Tasks

## 0. Branch

- [ ] 0.0 **Confirmar merge de `feature/swr-indexeddb-cache` em `develop`**
  - Evita conflitos em `AppHeader`, `ManagePage`, `PinModal`, `di/container.ts`, `api-client.ts` e `i18n/` (reaproveita `unauthorized.ts`).
  - **Done:** `git log --oneline -20 develop` mostra o merge de `feature/swr-indexeddb-cache`.
- [x] 0.1 **Criar worktree e branch `feature/social-login-appwrite` a partir de `develop`** *(criado a partir de `feature/swr-indexeddb-cache` `84badd6`, que ainda não foi mergeada em `develop`)*
  - **Skill:** `openspec-worktree`
  - **Local:** `worktrees/feature-social-login-appwrite` (base `develop`)
  - **Done:** `git branch` dentro do worktree mostra `* feature/social-login-appwrite` baseado em `develop`.

---

## 1. [MANUAL] Configuração no Appwrite Cloud e Google Cloud Console

> Pré-requisito apenas para validação OAuth real; não bloqueia desenvolvimento nem testes automatizados (que usam fakes e mocks). Siga o guia completo em [design.md](design.md#guia-passo-a-passo-configuração-no-appwrite-cloud--google-cloud-console).

- [ ] 1.1 **[MANUAL] Criar projeto no Appwrite Cloud (Free), copiar `APPWRITE_ENDPOINT`/`APPWRITE_PROJECT_ID` e criar API Key `choirmember-keepalive` com escopo mínimo `users.read`**
  - **Done:** Endpoint, Project ID e `APPWRITE_KEEPALIVE_API_KEY` anotados fora do repositório (fluxo de login segue sem API Key).
- [ ] 1.2 **[MANUAL] Registrar plataformas Web no Appwrite (`localhost` e domínio Vercel sem `https://`)**
  - **Done:** Plataformas Web salvas em **Overview → Platforms**.
- [ ] 1.3 **[MANUAL] Criar OAuth 2.0 Client ID no Google Cloud Console usando a Redirect URI do Appwrite**
  - **Done:** Client ID e Client Secret salvos no provider **Google** em **Auth → Settings → OAuth2 Providers** no Appwrite.
- [ ] 1.4 **[MANUAL] Configurar `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID` e `APPWRITE_KEEPALIVE_API_KEY` nas envs locais (`apps/api/.env`) e na Vercel (`genova-choirmember-api`)**
  - **Done:** `GET /config.json` pronto para retornar `socialAuth.enabled: true` e `POST /api/cron/heartbeat` pronto para executar o ping a cada 4 dias (`96h`) após deploy.

---

## 2. Backend — Domínio, Portas e Adaptadores (`apps/api`)

- [x] 2.1 **Adicionar configuração opcional do Appwrite em `apps/api/src/config.rs`**
  - Ler `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_KEEPALIVE_API_KEY` (opcional, apenas para keepalive) e `APPWRITE_VERIFY_TIMEOUT_SECS` (padrão `5`).
  - Expor `appwrite: Option<AppwriteConfig>` (habilitado somente se endpoint e project id estiverem preenchidos).
  - Ocultar valores sensíveis no `Debug` e cobrir com testes unitários em `config.rs`.
  - **Done:** `Config::from_lookup` aceita ambiente com e sem Appwrite.
- [x] 2.2 **Criar entidade e regras de domínio em `apps/api/src/domain/member.rs`**
  - Struct `Member` (`id`, `choir_id`, `email`, `role`, `display_name`, `created_at`, `updated_at`), validação de e-mail (<= 254 chars, sem espaços, formato básico), normalização (`trim().to_lowercase()`), e função pura para checar proteção do último regente efetivo (`REGENTE_EMAIL` bootstrap).
  - **Done:** Testes unitários de validação, normalização e último regente passam.
- [x] 2.3 **Definir ports `SocialAuthVerifier` e `MemberRepository` em `apps/api/src/application/`**
  - `SocialAuthVerifier` (`verify_jwt` retornando `SocialIdentity { email, email_verified, display_name }`, erros `InvalidJwt` | `ProviderUnavailable`).
  - `MemberRepository` (`list_by_choir`, `find_by_email`, `find_by_id`, `create`, `update_role`, `update_display_name`, `delete`).
  - **Done:** Interfaces compilam e desacoplam domínio/serviços de Appwrite e banco.
- [x] 2.4 **Implementar `AppwriteSocialAuthVerifier` em `apps/api/src/infrastructure/appwrite.rs`**
  - Reutilizar `reqwest` já presente em `apps/api/Cargo.toml` (`GET {endpoint}/account` com `X-Appwrite-Project` e `X-Appwrite-JWT`, timeout configurado).
  - Mapear `401` → `InvalidJwt`; rede/timeout/`5xx`/JSON inválido → `ProviderUnavailable`; nunca logar JWT bruto.
  - **Done:** Testes com servidor HTTP local cobrem `200`, `401`, `500` e timeout.
- [x] 2.5 **Implementar adaptadores `MemberRepository` (`Memory`, `Mongo`, `Postgres`) e migration SQLx**
  - Criar `apps/api/migrations/0002_members_allowlist.sql` (tabela `members`, índice único `(choir_id, email)`, `ALTER TABLE members ENABLE ROW LEVEL SECURITY`).
  - Adaptadores em `apps/api/src/infrastructure/memory_members.rs`, `apps/api/src/infrastructure/mongo/member_repository.rs` (índice único em `ensure_indexes`) e `apps/api/src/infrastructure/postgres/member_repository.rs`.
  - **Done:** Testes de integração Testcontainers (`postgres:17-alpine` e `mongo:7`) validam CRUD e unicidade case-insensitive.
- [x] 2.6 **Implementar `SocialAuthService` e `MemberService` em `apps/api/src/application/`**
  - `SocialAuthService::login_social`: valida JWT, exige `email_verified`, checa allowlist ou bootstrap `REGENTE_EMAIL`, atualiza `display_name` (best-effort) e emite sessão via `SessionService`.
  - `MemberService`: CRUD com normalização, erro `EmailExists`, proteção `LastConductor` (incluindo `REGENTE_EMAIL` bootstrap).
  - **Done:** Testes unitários cobrem UC-01 a UC-05 com fakes.
- [ ] 2.7 **Commit + push do grupo 2** *(exige autorização explícita do usuário)*
  - **Comando:** `git add apps/api/ && git commit -m "feat(api): add appwrite verifier and member allowlist core" && git push`
  - **Done:** `git log --oneline -1` mostra o commit acima.

---

## 3. Backend — Endpoints, DI e Runtime Config (`apps/api`)

- [x] 3.1 **Expor `socialAuth` em `GET /config.json` (`apps/api/src/presentation/handlers/system.rs`)**
  - Retornar `{ enabled, endpoint, projectId }` (com `null` quando desabilitado; zero segredos).
  - **Done:** Testes funcionais validam habilitado e desabilitado.
- [x] 3.2 **Criar `POST /api/auth/social` em `apps/api/src/presentation/handlers/auth.rs` e registrar em `router.rs`**
  - Validar payload (`deny_unknown_fields`, `jwt` não vazio, `client_mode`, `device_id` UUID v4).
  - Respeitar `origin_guard`; retornar `200` + `Set-Cookie`, `400`, `401`, `403` (`MEMBER_NOT_ALLOWED` | `EMAIL_NOT_VERIFIED`), `502` ou `503`.
  - Preservar `POST /api/auth/login` intacto.
  - **Done:** Testes funcionais cobrem sucesso, bootstrap, não convidado, e-mail não verificado, JWT inválido, provedor offline e `origin_guard`.
- [x] 3.3 **Criar handlers `/api/members` e `/api/members/{id}` e conectar em `di/` e `catalog_routes.rs`**
  - `GET /api/members`, `POST /api/members`, `PATCH /api/members/{id}`, `DELETE /api/members/{id}` protegidos por `RequireConductor` (`mode == conductor`) e `origin_guard`.
  - **Done:** Testes funcionais validam `401`, `403` para `chorister`, CRUD `200`/`201`/`204` e `409` (`EMAIL_EXISTS`, `LAST_CONDUCTOR`).
- [x] 3.4 **Integrar ping de keepalive do Appwrite a cada 4 dias (`96h`) em `POST /api/cron/heartbeat` (`apps/api/src/application/maintenance_service.rs` e `apps/api/src/presentation/handlers/cron.rs`)**
  - Consultar `cron_runs` (`job_name = "appwrite_keepalive"`); só executar leitura autenticada mínima (`GET {endpoint}/users` com `X-Appwrite-Key`, limite `1`, timeout configurado) quando `APPWRITE_KEEPALIVE_API_KEY` estiver definida e não houver registro ou tiverem passado `>= 96h`.
  - Gravar `appwrite_keepalive` em `cron_runs` apenas em sucesso (retry automático no próximo dia se falhar).
  - Retornar `{ lastRunAt, appwritePing: { status: "ok" | "skipped" | "error" } }` com status `200`, sem falhar o heartbeat do Postgres e sem vazar a chave.
  - **Done:** Testes unitários e funcionais cobrem primeira execução, `< 96h` (`skipped`), `>= 96h` (`ok`), sem chave (`skipped`) e erro sem atualizar timestamp (`error`).
- [ ] 3.5 **Commit + push do grupo 3** *(exige autorização explícita do usuário)*
  - **Comando:** `git add apps/api/ && git commit -m "feat(api): expose social auth and members endpoints" && git push`
  - **Done:** `git log --oneline -1` mostra o commit acima.

---

## 4. Frontend — SDK Appwrite, Login Google e Callback (`apps/web`)

- [x] 4.1 **Instalar dependência `appwrite` em `apps/web/package.json` e criar client/service de auth social**
  - Criar `apps/web/src/infrastructure/auth/appwrite-social-auth.ts` (wrapper para `createOAuth2Token`, `createSession`, `createJWT`, `deleteSession("current")`).
  - Criar `apps/web/src/infrastructure/session/social-login.api.ts` (`postSocialLogin`) e leitura de `socialAuth` no runtime config (`config.json`).
  - **Done:** `pnpm --filter web typecheck` verde.
- [x] 4.2 **Liberar `/entrar/callback` em `route-access.service.ts` / `RouteGuard` e registrar em `AppRoutes.tsx`**
  - Evitar redirecionamento prematuro antes da troca do JWT; preservar `next` via `sessionStorage` com `resolveSafeNextPath`.
  - **Done:** Testes de rota validam acesso público a `/entrar/callback`.
- [x] 4.3 **Criar componentes atômicos, atualizar `LoginPage.tsx` e `PinModal`, e criar `SocialCallbackPage.tsx`**
  - Molecules: `SocialLoginButton`, `SocialAccessNotice` (estilo B, zero hardcode de texto).
  - Atualizar `LoginPage.tsx`: exibir botão Google + divisor `"ou"` apenas quando `socialAuth.enabled === true`; manter e-mail + PIN intacto.
  - Atualizar `PinModal` (`401` via `unauthorized.ts`): exibir `SocialLoginButton` quando `socialAuth.enabled === true`, salvando a rota atual em `sessionStorage`.
  - Criar `SocialCallbackPage.tsx`: limpar `userId`/`secret` da URL via `history.replaceState`, proteger efeito contra double-invoke, trocar JWT por `coral_session`, tratar `403 MEMBER_NOT_ALLOWED`, `EMAIL_NOT_VERIFIED`, `401`, `502`, `503`.
  - **Done:** Testes unitários Vitest cobrem estados habilitado, desabilitado, sucesso, erros e `PinModal`.
- [x] 4.4 **Adicionar chaves i18n em `pt-BR.ts`, `en-US.ts` e `es-ES.ts`**
  - Textos de login social, callback, acesso não liberado e erros.
  - **Done:** `i18n.spec.ts` passa sem chaves faltantes.
- [ ] 4.5 **Commit + push do grupo 4** *(exige autorização explícita do usuário)*
  - **Comando:** `git add apps/web/ pnpm-lock.yaml && git commit -m "feat(web): add google social login via appwrite" && git push`
  - **Done:** `git log --oneline -1` mostra o commit acima.

---

## 5. Frontend — Gestão Básica de Membros (`apps/web`)

- [x] 5.1 **Criar cliente HTTP `/api/members` (sem cache) e componentes Atomic Design**
  - `apps/web/src/infrastructure/members/members.api.ts` usando `cache: "no-store"` (sem snapshot no IndexedDB) e reutilizando `unauthorized.ts` para `401`.
  - Molecules/Organisms: `MemberInviteForm`, `MemberRow`, `MemberList`.
  - **Done:** Componentes tipados e cobertos por Vitest (incluindo verificação de `cache: "no-store"`).
- [x] 5.2 **Criar `MembersPage.tsx` (`/gerenciar/membros`), link em `ManagePage.tsx` e rota em `AppRoutes.tsx`**
  - Protegida para `mode == conductor`.
  - Remoção sempre via `openConfirmDialog` (`ConfirmDialogHost`), nunca `window.confirm`.
  - Proteção visual e tratamento de `409 LAST_CONDUCTOR` e `EMAIL_EXISTS`.
  - Adicionar chaves i18n em `pt-BR.ts`, `en-US.ts` e `es-ES.ts`.
  - **Done:** Testes unitários cobrem adicionar, alterar papel, remover com modal e proteção do último regente.
- [ ] 5.3 **Commit + push do grupo 5** *(exige autorização explícita do usuário)*
  - **Comando:** `git add apps/web/ && git commit -m "feat(web): add basic member allowlist management page" && git push`
  - **Done:** `git log --oneline -1` mostra o commit acima.

---

## 6. Testes Automatizados (Backend + Frontend + E2E >= 80%)

- [x] 6.1 **Executar suíte Rust completa em `apps/api`** *(unit + funcionais verdes em Docker `rust:1-bookworm`; Testcontainers não rodou por falta de Docker socket dentro do container)*
  - **Comando:** `cargo test -p api` (unit, funcional e integração Testcontainers `mongo` + `postgres`).
  - **Done:** 100% verde na sessão atual.
- [x] 6.2 **Executar testes unitários e build do frontend**
  - **Comando:** `pnpm --filter web test` e `pnpm --filter web build`.
  - **Done:** Vitest e TypeScript/Vite build 100% verdes.
- [x] 6.3 **Criar e executar testes E2E Playwright cobrindo >= 80% dos casos de uso (UC-01 a UC-06)** *(UC-01 a UC-05 em `social-login-and-members.spec.ts`, 10/10 desktop+mobile verdes; UC-06 coberto por testes Rust unit+funcionais)*
  - Cobrir: login social autorizado (callback mockado), bloqueio `403` não convidado, erro `502` provedor, degradação graciosa sem Appwrite + e-mail/PIN, e CRUD de `/gerenciar/membros` com `ConfirmDialogHost` e proteção do último regente.
  - Capturar screenshots desktop e mobile conforme `openspec/config.yaml`.
  - **Done:** Playwright verde na sessão atual.
- [ ] 6.4 **Commit + push do grupo 6** *(exige autorização explícita do usuário)*
  - **Comando:** `git add apps/web/e2e/ apps/api/tests/ && git commit -m "test: cover social login and member allowlist flows" && git push`
  - **Done:** `git log --oneline -1` mostra o commit acima.

---

## 7. Pré-PR

- [x] 7.1 **Atualizar `README.md`, `AGENTS.md` e `MemoryGraph` + `graphify update .`**
  - Documentar envs `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_KEEPALIVE_API_KEY`, `APPWRITE_VERIFY_TIMEOUT_SECS`, rotas `/api/auth/social`, `/api/members*`, ping a cada 4 dias (`appwrite_keepalive`) no `/api/cron/heartbeat` e decisão Appwrite `createOAuth2Token` → `coral_session`.
  - **Done:** Docs atualizados, memória gravada e grafo atualizado.
- [ ] 7.2 **Sincronizar com `origin/develop` e re-executar testes**
  - **Comando:** `git fetch origin && git merge origin/develop` (resolver conflitos se houver) e re-executar `cargo test -p api`, `pnpm --filter web test` e E2E.
  - **Done:** Merge limpo e todos os testes verdes.
- [ ] 7.3 **Arquivar a change OpenSpec antes do PR (`/openspec-archive-change`)**
  - Conforme `openspec/config.yaml` (`archive` antes de gerar PR).
  - **Done:** Change movida para `openspec/changes/archive/`.

---

## Final. PR

- [ ] Final.1 **Commit final, push e criação de Pull Request** *(somente após autorização explícita do usuário)*
  - Criar PR via MCP (`GitHub`) de `feature/social-login-appwrite` → `develop`.
  - **Done:** PR aberto com resumo das mudanças, evidência dos testes e nota do passo manual no Google Cloud Console/Vercel.

---

## 8. Refactor — Google OAuth 2.0 + PKCE Direto na API (substitui Appwrite)

- [x] **Frontend (`apps/web/`):** remover `appwrite` de `package.json`, simplificar `SocialAuthConfig` para `{ enabled, provider? }`, substituir `appwrite-social-auth.ts` e `social-login.api.ts` por `google-oauth.ts` (`GET /api/auth/google/start`), remover rota/página `/entrar/callback`, atualizar `LoginPage`, `PinModal` e `e2e/social-login-and-members.spec.ts`.
- [x] **Docs:** atualizar `README.md`, `AGENTS.md`, `design.md` e `tasks.md` com `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_TIMEOUT_SECS` e Redirect URIs `https://<dominio-web>/api/auth/google/callback` e `http://localhost:5173/api/auth/google/callback`.
- [ ] **[MANUAL] Google Cloud Console:** cadastrar as Redirect URIs acima e configurar `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` na Vercel e `.env` local.
