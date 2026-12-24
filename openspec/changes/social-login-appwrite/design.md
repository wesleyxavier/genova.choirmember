## Atualização Vigente — Google OAuth 2.0 + PKCE Direto na API Rust (substitui Appwrite)

O fluxo social foi simplificado para **Google OAuth 2.0 + PKCE** server-side direto em `apps/api`:
- **Sem Appwrite:** dependência `appwrite` removida de `apps/web`, sem `APPWRITE_*`, sem keepalive `appwrite_keepalive` e sem origens extras de CSP.
- **Rotas:** `GET /api/auth/google/start?client_mode=...&device_id=...&next=...` inicia o OAuth com PKCE e cookie temporário de estado; `GET /api/auth/google/callback` valida state/PKCE, troca o `code` no Google, checa a allowlist e emite `coral_session` (ou redireciona para `/entrar?socialError=...&email=...`). A rota React `/entrar/callback` e `SocialCallbackPage` foram removidas.
- **Runtime config (`GET /config.json`):** `{ "socialAuth": { "enabled": true, "provider": "google" } }` quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estão definidos; `{ "enabled": false }` caso contrário.
- **Variáveis de ambiente (`apps/api`):** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_TIMEOUT_SECS` (padrão `5`).
- **Google Cloud Console — Authorized redirect URIs:**
  - Produção: `https://<dominio-web>/api/auth/google/callback`
  - Desenvolvimento local: `http://localhost:5173/api/auth/google/callback`

---

## Context

O `genova.choirmember` opera como dois projetos na Vercel (`apps/web` Vite/React 19/PWA com rewrite `/api/:path*` e `/config.json` para `apps/api` Rust/Axum serverless via `vercel_runtime` v2).
- `apps/api` já possui `reqwest 0.12` (`json`, `rustls-tls`), `sqlx 0.8` (`migrations/0001_initial_catalog.sql` com RLS), `mongodb =3.10.2`, `origin_guard`, `SessionService` (`coral_session` `HttpOnly; SameSite=Lax; Secure`) e padrão Ports & Adapters (`CATALOG_STORE=postgres|mongo`).
- `apps/web` usa `RouteGuard` em torno de todas as rotas (`AppRoutes.tsx`), Atomic Design (`atoms/`, `molecules/`, `organisms/`), `useI18n` (`pt-BR`, `en-US`, `es-ES`) e `ConfirmDialogHost` (`openConfirmDialog`).
- A change `direct-blob-upload-and-postgres-catalog` (PR #29, `dff52e9`) já está mergeada em `develop`: catálogo no Supabase PostgreSQL e sessões/rate limit/idempotência no MongoDB.
- A change `swr-indexeddb-cache` (branch `feature/swr-indexeddb-cache`, em andamento) introduz cache SWR no IndexedDB (`DB_VERSION = 2`, store `snapshots`, regra `D8` sem limpeza no logout), `RefreshBar` no `AppHeader`, centralização de `401` em `apps/web/src/infrastructure/http/unauthorized.ts` (`OPEN_PIN_MODAL_EVENT` → `PinModal`) e remoção dos helpers `fetch*` de `api-client.ts`.

## Goals / Non-Goals

**Goals:**
- Permitir login individual com conta Google usando Appwrite Auth (plano Free) sem depender de envio próprio de e-mails.
- Garantir compatibilidade com Safari ITP / iOS PWA usando `createOAuth2Token` + troca por `coral_session` first-party.
- Validar JWT no servidor (`apps/api`) atrás do port `SocialAuthVerifier`, sem API Key no fluxo de login.
- Executar ping de keepalive a cada **4 dias** (`96h`) no `POST /api/cron/heartbeat` existente (controlado por `appwrite_keepalive` em `cron_runs`) usando `APPWRITE_KEEPALIVE_API_KEY` opcional (`users.read`) para evitar pausa de 7 dias no Appwrite Cloud Free.
- Gerenciar allowlist básica de membros (`conductor` / `chorister`) atrás do port `MemberRepository` (`Memory`, `Mongo`, `Postgres`), com bootstrap seguro via `REGENTE_EMAIL` e proteção do último regente.
- Preservar login por e-mail + PIN e degradação graciosa quando Appwrite não estiver configurado.
- Fornecer guia passo a passo completo de setup no Appwrite Cloud e Google Cloud Console.

**Non-Goals:**
- Multi-coral (`RF42`), naipe na nuvem (`RF43`), migração automática do código legado (`RF44`).
- Substituir `coral_session` no MongoDB por sessões do Appwrite.
- Convite em lote ou mensagem pronta para WhatsApp (fica fora deste recorte).
- Outros provedores OAuth além de Google.

## Decisions

### D1 — Appwrite apenas como broker OAuth (`createOAuth2Token` → JWT → `coral_session`)
- **Decisão:** `apps/web` inicia `account.createOAuth2Token({ provider: OAuthProvider.Google, success, failure })`, recebe `userId` e `secret` em `/entrar/callback`, limpa a URL com `history.replaceState`, cria sessão temporária no Appwrite (`createSession`), gera JWT de curta duração (`createJWT()`), envia `POST /api/auth/social` e apaga a sessão temporária do Appwrite (`deleteSession("current")`, best-effort).
- **Por quê:** `createOAuth2Session` falha em Safari/iOS PWA por bloqueio de cookies third-party entre o domínio da Vercel e o domínio `cloud.appwrite.io`. Já a troca por `coral_session` preserva `origin_guard`, expiração `web` (15m) / `pwa_standalone` (30d) e todo o middleware existente.
- **Alternativa rejeitada:** `createOAuth2Session` direto (quebra em Safari/iOS standalone PWA); substituir `coral_session` pelo Appwrite (exigiria reescrever todos os extractors e perderia same-origin proxy).

### D2 — Validação server-side sem API Key via `SocialAuthVerifier`
- **Decisão:** Criar trait `SocialAuthVerifier` em `apps/api/src/application/ports.rs` com método `verify_jwt(&self, jwt: &str) -> Result<SocialIdentity, SocialVerifyError>`. A implementação `AppwriteSocialAuthVerifier` usa o `reqwest::Client` já disponível em `Cargo.toml` para chamar `GET {APPWRITE_ENDPOINT}/account` com headers `X-Appwrite-Project: {project_id}` e `X-Appwrite-JWT: {jwt}`, e timeout de `APPWRITE_VERIFY_TIMEOUT_SECS` (padrão `5s`).
- **Por quê:** O endpoint `/account` autenticado com `X-Appwrite-JWT` não exige API Key administrativa (menor privilégio), retorna `email`, `emailVerification` e `name` e é trivial de testar com `FakeSocialAuthVerifier` e servidor HTTP local.
- **Mapeamento de erro:** `401` do Appwrite → `401 InvalidJwt`; rede/timeout/`5xx`/JSON inválido → `502 ProviderUnavailable`; nunca logar o JWT bruto.

### D3 — Allowlist via `MemberRepository` (`Memory` / `Mongo` / `Postgres`)
- **Decisão:** Adicionar `Member` em `apps/api/src/domain/member.rs` e trait `MemberRepository` em `apps/api/src/application/catalog/ports.rs`, seguindo o mesmo padrão `CATALOG_STORE=postgres|mongo` já usado em `apps/api/src/di/data.rs`.
  - Migration `apps/api/migrations/0002_members_allowlist.sql`:
    ```sql
    CREATE TABLE IF NOT EXISTS members (
        id           TEXT PRIMARY KEY,
        choir_id     TEXT NOT NULL,
        email        TEXT NOT NULL,
        role         TEXT NOT NULL CHECK (role IN ('conductor', 'chorister')),
        display_name TEXT,
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL,
        UNIQUE (choir_id, email)
    );
    CREATE INDEX IF NOT EXISTS idx_members_choir_role_email ON members (choir_id, role, email);
    ALTER TABLE members ENABLE ROW LEVEL SECURITY;
    ```
  - No MongoDB: collection `members` com índice único `{ choir_id: 1, email: 1 }`.
- **Por quê:** Reaproveita exatamente a arquitetura e migrations SQLx existentes; RLS habilitado sem policies impede exposição via PostgREST.

### D4 — Bootstrap `REGENTE_EMAIL` e proteção do último regente
- **Decisão:** Se `REGENTE_EMAIL` estiver configurado, ele é normalizado e tratado como regente efetivo de bootstrap (`isBootstrap: true` quando listado ou incluído virtualmente na resposta de `GET /api/members` caso não exista linha persistida).
  - Contagem de regentes efetivos = `count(members where role == 'conductor') + (1 se REGENTE_EMAIL existe e não está duplicado na lista como conductor)`.
  - Operações `PATCH` (rebaixar para `chorister`) e `DELETE` retornam `409 Conflict` (`LAST_CONDUCTOR`) se resultarem em `0` regentes efetivos ou se tentarem remover/rebaixar o acesso efetivo de `REGENTE_EMAIL`.
- **Por quê:** Garante que o dono do coral nunca fique trancado fora após deploy inicial ou edição acidental.

### D5 — Configuração pública em `GET /config.json` e feature flag
- **Decisão:** `apps/api/src/presentation/handlers/system.rs` adiciona:
  ```json
  "socialAuth": {
    "enabled": true,
    "endpoint": "https://<region>.cloud.appwrite.io/v1",
    "projectId": "<project_id>"
  }
  ```
  Quando qualquer uma das variáveis estiver ausente/vazia, retorna `{ "enabled": false, "endpoint": null, "projectId": null }`.
- **Por quê:** Evita variáveis `VITE_*` duplicadas em build time; o mesmo bundle `apps/web` serve dev, preview e produção.

### D6 — Coexistência e Rota Pública `/entrar/callback`
- **Decisão:** `POST /api/auth/login` permanece ativo sem mudanças. Em `apps/web/src/domain/services/route-access.service.ts` (e `RouteGuard`), `/entrar/callback` passa a ser permitido sem sessão autenticada, evitando redirecionamento prematuro antes da troca do JWT.
- **Preservação de `next`:** antes de iniciar `createOAuth2Token`, o frontend salva `resolveSafeNextPath(searchParams.get("next"))` em `sessionStorage` e lê/limpa no `/entrar/callback` (URLs de redirect do OAuth ficam estáticas e previsíveis).

### D7 — Contratos HTTP

| Método | Rota | Auth | Request | Respostas |
| --- | --- | --- | --- | --- |
| `GET` | `/config.json` | Pública | — | `200` com `socialAuth` |
| `POST` | `/api/auth/social` | Pública + `origin_guard` | `{ jwt, client_mode, device_id }` | `200` + `Set-Cookie`, `400`, `401`, `403` (`MEMBER_NOT_ALLOWED` \| `EMAIL_NOT_VERIFIED`), `502`, `503` |
| `GET` | `/api/members` | `mode == conductor` | — | `200` `{ members: MemberView[] }`, `401`, `403` |
| `POST` | `/api/members` | `mode == conductor` + `origin_guard` | `{ email, role }` | `201` `MemberView`, `400`, `401`, `403`, `409` (`EMAIL_EXISTS`) |
| `PATCH` | `/api/members/{id}` | `mode == conductor` + `origin_guard` | `{ role }` | `200` `MemberView`, `400`, `401`, `403`, `404`, `409` (`LAST_CONDUCTOR`) |
| `DELETE` | `/api/members/{id}` | `mode == conductor` + `origin_guard` | — | `204`, `401`, `403`, `404`, `409` (`LAST_CONDUCTOR`) |

`MemberView`: `{ id, email, role, displayName, isBootstrap, createdAt, updatedAt }`.

---

### D8 — Ping de keepalive a cada 4 dias no `POST /api/cron/heartbeat`
- **Decisão:** Estender `MaintenanceService::heartbeat()` (já acionado diariamente pelo `pg_cron` às `03:00 BRT`) com um port opcional `SocialAuthKeepalive` implementado em `apps/api/src/infrastructure/appwrite.rs`. Sem criar novo job `pg_cron`, a API consulta `cron_runs` (`job_name = "appwrite_keepalive"`) e só executa o ping se não houver registro ou se `now - last_run_at >= 96h` (4 dias).
- **Chamada:** `GET {endpoint}/users` autenticado com `X-Appwrite-Project` e `X-Appwrite-Key`, limite `1` (formato `queries[]` da versão Appwrite em uso; ex.: JSON `{"method":"limit","values":[1]}` no Appwrite 1.5+), e timeout `APPWRITE_VERIFY_TIMEOUT_SECS`.
- **Resiliência:** Em sucesso, atualiza `appwrite_keepalive` em `cron_runs`. Em falha, **não** atualiza o timestamp (garante retry automático no heartbeat do dia seguinte) e responde `200` com `{ lastRunAt, appwritePing: { status: "error" } }` sem derrubar o heartbeat do Postgres nem vazar a API Key.
- **Por quê:** Apenas `/v1/health` pode não resetar o contador de 7 dias de inatividade no plano Free do Appwrite; rodar a cada 4 dias evita tráfego desnecessário e mantém margem de 3 retries diários antes da pausa.

### D9 — Integração com `swr-indexeddb-cache` (`PinModal`, `GET /api/members` sem cache e ordem de merge)
- **Decisão:**
  1. **Reautenticação `401` no `PinModal`:** reutilizar `SocialLoginButton` dentro do `PinModal` quando `socialAuth.enabled: true`, salvando a rota atual em `sessionStorage` antes de iniciar `createOAuth2Token`.
  2. **`GET /api/members` sempre sem cache:** `members.api.ts` usa `cache: "no-store"` (sem ler nem gravar snapshots no IndexedDB, igual `fetchStorageUsage` e `getChoristerProfile`) e reutiliza o tratamento de `401` de `apps/web/src/infrastructure/http/unauthorized.ts`.
  3. **Cache após logout (`D8` do `swr-indexeddb-cache`):** mantido inalterado (snapshots não são apagados no logout).
  4. **Ordem de execução:** abrir o worktree e implementar `social-login-appwrite` **após** o merge de `feature/swr-indexeddb-cache` em `develop` para evitar conflitos em `AppHeader`, `ManagePage`, `di/container.ts`, `api-client.ts` e `i18n/`.

## Guia Passo a Passo: Configuração no Appwrite Cloud + Google Cloud Console

> Execute estes passos manualmente antes de testar o login Google real. Não commite Client ID/Secret nem chaves em arquivos do repositório.

### Etapa 1 — Criar projeto no Appwrite Cloud (Plano Free)
1. Acesse [https://cloud.appwrite.io](https://cloud.appwrite.io) e crie sua conta (ou faça login).
2. Clique em **Create project**, dê o nome `genova-choirmember` e escolha a região disponível mais próxima dos usuários.
3. No painel do projeto, abra **Overview → Settings** e copie:
   - **Project ID** → valor de `APPWRITE_PROJECT_ID`.
   - **API Endpoint** (ex.: `https://<regiao>.cloud.appwrite.io/v1`) → valor de `APPWRITE_ENDPOINT`.
4. **Para o login:** não é necessário API Key do Appwrite.
5. **Para o ping anti-pausa a cada 4 dias (recomendado no plano Free):**
   - Vá em **Overview → Integrations → API Keys → Create API key**.
   - Nome: `choirmember-keepalive`.
   - Em **Scopes**, marque **apenas** `users.read` (menor privilégio).
   - Copie o secret gerado → valor de `APPWRITE_KEEPALIVE_API_KEY` (nunca commite no repositório).

### Etapa 2 — Registrar a Plataforma Web no Appwrite
1. No menu lateral do projeto Appwrite, vá em **Overview → Platforms → Add platform → Web App**.
2. Adicione um registro para cada hostname **sem `https://` e sem path**:
   - Desenvolvimento local: `localhost`
   - Produção Vercel: `<seu-dominio-web>.vercel.app` (ou domínio customizado do coral)
   - Preview Vercel (se for testar PRs): `*.vercel.app` (confirme no console se wildcard é aceito ou use o domínio específico do preview).

### Etapa 3 — Habilitar o Provider Google no Appwrite (e copiar a Redirect URI)
1. Vá em **Auth → Settings → OAuth2 Providers → Google**.
2. Copie a **OAuth2 Redirect URI** exibida pelo próprio Appwrite (formato `https://<regiao>.cloud.appwrite.io/v1/account/sessions/oauth2/callback/google/<project_id>`).
3. Mantenha essa aba aberta — você vai colar o Client ID e Client Secret aqui no passo 5.

### Etapa 4 — Criar credenciais OAuth 2.0 no Google Cloud Console
1. Acesse [https://console.cloud.google.com](https://console.cloud.google.com) e selecione ou crie um projeto (ex.: `kit-ensaio-coral`).
2. Vá em **APIs & Services → OAuth consent screen**:
   - User Type: **External**.
   - Preencha App name, User support email e Developer contact email.
   - Em **Scopes**, mantenha apenas os básicos (`openid`, `email`, `profile`).
   - Se o app ficar em modo **Testing**, adicione os e-mails Google de teste em **Test users**. Para liberar para qualquer coralista convidado, clique em **Publish app** após validar.
3. Vá em **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**:
     - `http://localhost:5173` (dev Vite — ajuste se usar outra porta)
     - `https://<seu-dominio-web>.vercel.app`
   - **Authorized redirect URIs**:
     - Cole exatamente a **Redirect URI** copiada do Appwrite na Etapa 3.
4. Clique em **Create** e copie **Client ID** e **Client Secret**.

### Etapa 5 — Concluir o Provider Google no Appwrite
1. Volte à aba do Appwrite (**Auth → Settings → OAuth2 Providers → Google**).
2. Ative o toggle **Enabled**.
3. Cole o **Client ID** em **App ID** e o **Client Secret** em **App Secret**.
4. Clique em **Update** para salvar.

### Etapa 6 — Configurar variáveis de ambiente (API e Vercel)
Defina apenas no backend `apps/api` (o frontend lê automaticamente via `GET /config.json`):

| Variável | Onde configurar | Exemplo / Observação |
| --- | --- | --- |
| `APPWRITE_ENDPOINT` | `apps/api/.env` local + Vercel `genova-choirmember-api` | `https://<regiao>.cloud.appwrite.io/v1` |
| `APPWRITE_PROJECT_ID` | `apps/api/.env` local + Vercel `genova-choirmember-api` | ID copiado na Etapa 1 |
| `APPWRITE_KEEPALIVE_API_KEY` | Opcional (`Secret` na Vercel `genova-choirmember-api`) | API Key com escopo apenas `users.read` para o ping a cada 4 dias no `/api/cron/heartbeat` |
| `APPWRITE_VERIFY_TIMEOUT_SECS` | Opcional | Padrão `5` |
| `APP_URL` | Já existente | Deve bater com a origem do frontend (`http://localhost:5173` ou `https://<seu-dominio-web>.vercel.app`) para o `origin_guard` |
| `REGENTE_EMAIL` | Já existente | E-mail Google do regente principal (bootstrap automático como `conductor`) |

Após alterar as envs na Vercel, execute **Redeploy** no projeto `genova-choirmember-api`.

### Etapa 7 — Verificação rápida pós-configuração
1. Abra `https://<seu-dominio-web>/config.json` e confirme `"socialAuth": { "enabled": true, ... }`.
2. Abra `/entrar` e confirme o botão **"Entrar com Google"**.
3. Entre com o `REGENTE_EMAIL` → deve abrir `/` em modo `conductor`.
4. Entre com um e-mail Google **não** cadastrado → deve exibir `"Acesso não liberado. Peça ao regente para convidar <email>"`.
5. No perfil do regente, abra `/gerenciar/membros`, adicione o segundo e-mail e repita o login → deve entrar como `chorister`.

### Troubleshooting rápido
- `redirect_uri_mismatch` no Google → a URI no Google Cloud Console não é idêntica à mostrada no card Google do Appwrite.
- `Invalid origin` / erro de plataforma no Appwrite → faltou cadastrar o hostname em **Overview → Platforms → Web App** (sem `https://`).
- `403` sem mensagem no `POST /api/auth/social` → `APP_URL` ou `CORS_ALLOWED_ORIGINS` da API não inclui a origem do frontend (`origin_guard`).
- Appwrite pausado após 7 dias sem uso → reative o projeto no console do Appwrite Cloud; enquanto isso, e-mail + PIN continua funcionando.

---

## Risks / Trade-offs

- **[Appwrite Free pausa após 7 dias de inatividade]** → Mitigado pelo ping autenticado a cada 4 dias (`96h`) em `POST /api/cron/heartbeat` (`appwrite_keepalive` em `cron_runs` + `APPWRITE_KEEPALIVE_API_KEY`, escopo `users.read`), com retry automático no dia seguinte em caso de falha. E-mail + PIN segue ativo como fallback.
- **[Secret temporário na query string de `/entrar/callback`]** → O frontend remove `userId` e `secret` da URL imediatamente via `history.replaceState`, troca por JWT de curta duração e encerra a sessão temporária no Appwrite (best-effort).
- **[Google OAuth Consent Screen em modo Testing]** → Apenas `Test users` conseguem autenticar até publicar o app. Documentado na Etapa 4.
- **[3º serviço externo: Appwrite + Supabase + MongoDB]** → Isolado atrás do port `SocialAuthVerifier`, permitindo substituição futura (ex.: Supabase Auth ou OAuth direto) sem alterar handlers nem frontend de catálogo.
- **[Duplicidade de adaptadores Mongo/Postgres]** → Mitigada seguindo o padrão exato de `CATALOG_STORE` já existente em `apps/api/src/di/data.rs`.

## Migration Plan

1. Aplicar migration `0002_members_allowlist.sql` automaticamente via `run_migrations` no startup da API (`CATALOG_STORE=postgres`) ou criação de índice único no MongoDB (`CATALOG_STORE=mongo`).
2. Fazer deploy de `apps/api` e `apps/web` **antes** de definir `APPWRITE_*` (login e-mail + PIN segue intacto e botão Google fica oculto).
3. Executar o Guia Passo a Passo no Appwrite Cloud e Google Cloud Console.
4. Definir `APPWRITE_ENDPOINT` e `APPWRITE_PROJECT_ID` na Vercel e fazer redeploy da API.
5. Validar com `REGENTE_EMAIL` e conta de teste.
6. **Rollback:** remover `APPWRITE_ENDPOINT`/`APPWRITE_PROJECT_ID` e fazer redeploy — o botão Google some instantaneamente e o login e-mail + PIN segue operando.

## Open Questions

Nenhuma pergunta pendente. Decisões confirmadas em 2026-12-21:
- **Bootstrap de regente:** manter único `REGENTE_EMAIL`; regentes de teste adicionais serão criados pela allowlist (`/gerenciar/membros` com papel `conductor`).
- **Keepalive a cada 4 dias:** incluído no `POST /api/cron/heartbeat` existente com throttle de `96h` via `appwrite_keepalive` em `cron_runs` e `APPWRITE_KEEPALIVE_API_KEY` (`users.read`).
- **Compatibilidade com `swr-indexeddb-cache` (decidido em 2026-12-21):** `PinModal` ganha botão Google quando `socialAuth.enabled: true`; `GET /api/members` sempre sem cache (`no-store`); regra `D8` mantida e implementação sequenciada após merge de `feature/swr-indexeddb-cache` em `develop`.
