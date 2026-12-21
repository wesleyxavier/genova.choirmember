## Why

O Kit de Ensaio do Coral hoje autentica usuários apenas com credenciais estáticas em variáveis de ambiente (`REGENTE_EMAIL`/`REGENTE_PIN` e `CORALISTA_EMAIL`/`CORALISTA_PIN`), sem identidade individual nem controle de membros autorizados. Adotar **Login Social com Google via Appwrite Auth (plano Free)** delega a autenticação à infraestrutura do Google/Appwrite, evita limites de envio de e-mail próprio e permite liberar ou revogar acesso por e-mail mantendo a sessão própria `coral_session` na API Rust.

## What Changes

- Adicionar autenticação OAuth2 Google no frontend (`apps/web`) via `appwrite` Web SDK, com botão "Entrar com Google" em `/entrar` e rota de callback `/entrar/callback` que troca o JWT Appwrite de curta duração por uma sessão `coral_session`.
- Adicionar endpoint `POST /api/auth/social` na API Rust (`apps/api`) atrás do port `SocialAuthVerifier`, validando o JWT junto ao Appwrite (`GET {endpoint}/account`), verificando a allowlist de membros (mais fallback de bootstrap `REGENTE_EMAIL`) e emitindo o cookie `coral_session` existente no MongoDB.
- Expor configuração pública de login social (`socialAuth: { enabled, endpoint, projectId }`) em `GET /config.json`, mantendo o recurso desativado graciosamente quando as variáveis do Appwrite não estiverem definidas.
- Adicionar gestão básica de membros autorizados (allowlist com papel `conductor` ou `chorister`) atrás do port `MemberRepository` (adaptadores `Memory`, `Mongo` e `Postgres` + migration `0002_members_allowlist.sql` com RLS), com endpoints `GET /api/members`, `POST /api/members`, `PATCH /api/members/{id}` e `DELETE /api/members/{id}` restritos ao regente (`mode == conductor`).
- Adicionar tela `/gerenciar/membros` em `apps/web` com Atomic Design, i18n (`pt-BR`, `en-US`, `es-ES`) e confirmações via `ConfirmDialogHost` para listar, adicionar, alterar papel e remover membros (impedindo remover ou rebaixar o último regente).
- Adicionar ping de keepalive a cada **4 dias** no `POST /api/cron/heartbeat` existente (`pg_cron` + `pg_net`), controlando o intervalo pelo job `appwrite_keepalive` na tabela `cron_runs` e usando `APPWRITE_KEEPALIVE_API_KEY` opcional (escopo mínimo `users.read`) para evitar a pausa automática de 7 dias do plano Free do Appwrite, em modo best-effort (não falha o heartbeat do Postgres e retenta no dia seguinte se falhar).
- Reutilizar `SocialLoginButton` dentro do `PinModal` quando `socialAuth.enabled: true`, permitindo reautenticação com Google em respostas `401` (integração com `apps/web/src/infrastructure/http/unauthorized.ts` introduzido por `swr-indexeddb-cache`).
- Manter `GET /api/members` e `/gerenciar/membros` sempre **sem cache** (`cache: "no-store"`, sem snapshot no IndexedDB), preservando a regra `D8` do `swr-indexeddb-cache` e sequenciando a implementação após o merge de `feature/swr-indexeddb-cache` em `develop`.
- Preservar o login atual por e-mail e PIN (`POST /api/auth/login`) como fallback coexistente.
- Incluir guia passo a passo completo de configuração do Appwrite Cloud e Google Cloud Console em `design.md`.

## Capabilities

### New Capabilities
- `social-login-appwrite`: Fluxo de Login Social Google via Appwrite Auth, exposição de configuração pública runtime em `/config.json`, validação server-side do JWT Appwrite em `POST /api/auth/social`, emissão de `coral_session`, bloqueio de não convidados (`403`) e coexistência com login por e-mail e PIN.
- `member-allowlist`: Allowlist básica de membros autorizados por e-mail normalizado e papel (`conductor` | `chorister`), bootstrap seguro via `REGENTE_EMAIL`, proteção contra remover/rebaixar o último regente, API CRUD protegida para regente e tela `/gerenciar/membros`.

### Modified Capabilities
<!-- Nenhuma spec existente em openspec/specs/ é alterada por delta MODIFIED nesta change. Nota: openspec/specs/acesso-e-seguranca/spec.md ainda descreve a Fase 1 legada (entrada direta Netlify/Next.js) e permanece intocada para evitar perda de histórico no archive. -->

## Impact

- `apps/api/`:
  - `src/config.rs`: novas envs opcionais `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_KEEPALIVE_API_KEY` (escopo mínimo `users.read`, apenas para heartbeat a cada 4 dias) e `APPWRITE_VERIFY_TIMEOUT_SECS` (padrão `5`).
  - `src/domain/`: novo módulo `member.rs` (entidade `Member`, validação/normalização de e-mail, regras de último regente).
  - `src/application/`: novos ports (`SocialAuthVerifier`, `MemberRepository`), `SocialAuthService` e `MemberService`.
  - `src/infrastructure/`: cliente HTTP Appwrite (`reqwest` ou já disponível — verificar `Cargo.toml` no design), adaptadores `Memory`, `Mongo` e `Postgres` para `MemberRepository`.
  - `migrations/0002_members_allowlist.sql`: tabela `members` com RLS habilitado sem policies `anon`/`authenticated`.
  - `src/presentation/`: handlers `/api/auth/social` e `/api/members*`, atualização de `/config.json`, `router.rs` e `di/`.
- `apps/web/`:
  - `package.json`: nova dependência `appwrite`.
  - `src/infrastructure/auth/` e `src/infrastructure/session/`: adapter `AppwriteSocialAuthClient`, chamadas `POST /api/auth/social` e `/api/members*`.
  - `src/presentation/pages/LoginPage.tsx`, nova `SocialCallbackPage.tsx` (`/entrar/callback`), nova `MembersPage.tsx` (`/gerenciar/membros`) e `PinModal` (botão Google para reautenticação `401`).
  - `src/presentation/routes/AppRoutes.tsx` e `src/i18n/locales/{pt-BR,en-US,es-ES}.ts`.
  - Dependência de ordem: aplicar esta change após o merge de `feature/swr-indexeddb-cache` em `develop`.
- Serviços externos: Appwrite Cloud (projeto Free com provider Google OAuth2) + Google Cloud Console (OAuth Client ID/Secret).
- Compatibilidade: login e-mail + PIN, `coral_session`, `origin_guard`, uploads Blob e catálogo de músicas permanecem compatíveis e inalterados.
