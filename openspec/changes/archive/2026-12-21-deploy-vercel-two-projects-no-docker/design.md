# Design

## Context

Veja `proposal.md` para motivação e escopo. Estado atual observado no repositório:

- `apps/api/src/main.rs` inicia um servidor TCP `axum::serve` usando `build_router_with(state, Router::new().merge(catalog).merge(files))`, que serve `/api/*`, `/config.json` e o fallback estático da SPA (`spa_service(&state.config.static_dir)`).
- `apps/api/src/infrastructure/mongo/mod.rs` já define `MONGO_TIMEOUT = Duration::from_secs(5)` para `connect_timeout` e `server_selection_timeout`.
- `apps/api/src/presentation/cookies.rs` emite o cookie `coral_session` com `Path=/; HttpOnly; SameSite=Lax` e adiciona `; Secure` quando `config.is_https()` (`APP_URL` com prefixo `https://`).
- `apps/api/src/presentation/middleware/origin_guard.rs` bloqueia métodos mutáveis (`POST`, `PUT`, `PATCH`, `DELETE`) cujo `Origin` (ou `Referer`) não conste em `state.config.allowed_origins()` (`APP_URL` + `CORS_ALLOWED_ORIGINS`).
- `apps/api/src/presentation/router.rs` define `UPLOAD_BODY_LIMIT` em `10 MB + 64 KB`, mas o plano Vercel Hobby impõe limite de `4.5 MB` de request/response.
- `apps/web/` é uma SPA/PWA Vite (`vite build` -> `dist/`), com `vite-plugin-pwa` (Serwist `injectManifest`).
- `docker/compose.app.yml` permanece como stack local (MongoDB + container `app`).
- A documentação de migração já existe em `./migrar/` (8 arquivos `.md`, centralizados em `00-PRD-migracao.md`).

## Goals / Non-Goals

**Goals:**
- Publicar o monorepo `genova.choirmember` em dois projetos Vercel independentes sem Docker: `genova-choirmember-api` (`rootDirectory: apps/api`) e `genova-choirmember-web` (`rootDirectory: apps/web`).
- Executar a API Rust/Axum no runtime nativo `vercel_runtime` v2 com `features = ["axum"]`, via entrypoint `api/axum.rs`, preservando `src/main.rs` para Docker/dev local.
- Manter navegação de mesma origem no navegador via proxy rewrite em `apps/web/vercel.json` (`/api/:path*` e `/config.json` -> URL pública da API).
- Garantir configuração segura de variáveis `Secret` (`sensitive`) em MAIÚSCULAS e diagnóstico real de falha MongoDB no `stderr` sem vazar `MONGODB_URI`.
- Explicitar os limites do plano Hobby (`300 s` Fluid Compute, `4.5 MB` payload) e o caminho futuro para uploads até `10 MB` (Signed URLs atrás de `FileStore`).

**Non-Goals:**
- Implementar Signed URLs ou Object Storage externo nesta mudança (apenas registrar como evolução futura atrás de `FileStore`).
- Remover ou quebrar `apps/api/src/main.rs` ou `docker/compose.app.yml`.
- Alterar `./migrar/` ou regras de negócio de catálogo/estudo/autenticação.
- Fazer upgrade para Vercel Pro.

## Decisions

### 1. Arquitetura em 2 projetos Vercel independentes sem Docker (Opção B)
- **Escolha:** Criar dois projetos na Vercel apontando para o mesmo repositório Git: `genova-choirmember-api` (`rootDirectory: apps/api`) e `genova-choirmember-web` (`rootDirectory: apps/web`).
- **Racional:** Separa ciclo de build e cache entre CDN estática (Vite) e função serverless Rust (Axum), evita Docker em produção e simplifica rollback independente.
- **Alternativas consideradas:** Projeto único com container Docker (rejeitado pela decisão Opção B sem Docker); projeto único misturando build Node + Rust em um só `vercel.json` (rejeitado por acoplar builds e aumentar risco de regressão).

### 2. Runtime nativo `vercel_runtime` v2 com `features = ["axum"]` e `api/axum.rs`
- **Escolha:** Adicionar `vercel_runtime` v2 (`features = ["axum"]`) em `apps/api/Cargo.toml` standalone e criar `apps/api/api/axum.rs` reaproveitando `api::config::Config`, `api::infrastructure::mongo`, `api::di::AppState` e `build_router_with` (com rotas de catálogo e arquivos). Manter `src/main.rs` intacto para execução local/Docker.
- **Racional:** Evita duplicar rotas, middlewares ou regras de domínio entre local e serverless. Mantém inicialização lazy/reutilizável por instância serverless (warm invocations reutilizam pool MongoDB e `AppState`).
- **Alternativas consideradas:** Reescrever endpoints em TypeScript/Node serverless (rejeitado por descartar o backend Rust/Axum existente).

### 3. Proxy de mesma origem via `apps/web/vercel.json`
- **Escolha:** Configurar rewrites em `apps/web/vercel.json` encaminhando `/api/:path*` e `/config.json` para a URL pública da API (`https://<api-domain>/api/:path*` e `https://<api-domain>/config.json`), seguidos pelo fallback SPA (`/(.*)` -> `/index.html`).
- **Racional:** O navegador enxerga API e SPA sob a mesma origem (`https://<web-domain>`), permitindo cookie `coral_session` com `HttpOnly; SameSite=Lax; Secure` sem exigir cookies cross-site (`SameSite=None`) e mantendo `origin_guard` ativo.
- **Requisito complementar:** `APP_URL` da API deve ser a URL pública do frontend (ou a URL do frontend deve constar em `CORS_ALLOWED_ORIGINS`), garantindo que `origin_guard` aceite requisições mutáveis e `config.is_https()` habilite `; Secure`.

### 4. Variáveis `Secret` (`sensitive`) em MAIÚSCULAS
- **Escolha:** Configurar no projeto `genova-choirmember-api` como variáveis `Secret` (`sensitive`): `MONGODB_URI`, `SESSION_SECRET`, `REGENTE_EMAIL`, `REGENTE_PIN`, `CORALISTA_EMAIL`, `CORALISTA_PIN` e `APP_URL`.
- **Racional:** Alinha exatamente aos nomes lidos por `Config::from_lookup` em `apps/api/src/config.rs` e impede leitura de segredos após gravação na Vercel.

### 5. MongoDB Atlas, timeouts de `5s` e log seguro no `stderr`
- **Escolha:** Conectar ao MongoDB Atlas via TLS (`mongodb+srv://`), liberar Network Access (`0.0.0.0/0` ou Static IP), manter `connect_timeout = 5s` e `server_selection_timeout = 5s` (já presentes em `apps/api/src/infrastructure/mongo/mod.rs`) e garantir que erros de inicialização/conexão sejam registrados no `stderr` sem incluir `MONGODB_URI` ou credenciais.
- **Racional:** Evita travar a função serverless em cold start quando há bloqueio de rede ou credencial inválida e permite diagnóstico rápido nos logs da Vercel sem vazamento de segredos.

### 6. Limites Vercel Hobby (`300 s` e `4.5 MB`)
- **Escolha:** Aceitar o limite de `4.5 MB` de payload request/response nesta entrega para PDFs e requisições, documentando PDFs entre `4.5 MB` e `10 MB` como restrição conhecida. Planejar evolução futura com Signed URLs em Object Storage atrás da trait `FileStore`.
- **Racional:** O limite de `4.5 MB` é imposto pela plataforma Vercel e não pode ser contornado por `UPLOAD_BODY_LIMIT` no Axum. A duração de `300 s` com Fluid Compute cobre cold start e operações normais.

### 7. Modelo de execução e validação
- **Executor:** `Gemini Helium (Medium)` (novo subagente por tarefa).
- **Revisor:** `Gemini Helium (High)` (novo subagente ao final).
- **Regra de testes:** Executar suíte de testes SOMENTE após finalizar toda a implementação.

## Risks / Trade-offs

- **[Payload acima de 4.5 MB em uploads/downloads de PDF]** → Documentado como restrição conhecida do plano Vercel Hobby; evolução futura via Signed URLs em Object Storage atrás da interface `FileStore`.
- **[Cold start de função Rust + inicialização MongoDB]** → Timeouts explícitos de `5s`, reutilização de `AppState`/`Database` em invocações quentes e limite de `300 s` com Fluid Compute.
- **[`origin_guard` rejeitando `POST /api/auth/login` com 403]** → Definir `APP_URL` exatamente como a URL pública do frontend (ou incluí-la em `CORS_ALLOWED_ORIGINS`) e validar `Origin` após configurar rewrites.
- **[Rejeição de conexão do MongoDB Atlas por IP dinâmico serverless]** → Configurar `0.0.0.0/0` (ou Static IP, se disponível) no Network Access do Atlas com usuário restrito e TLS obrigatório.
- **[Vazamento acidental de `MONGODB_URI` em logs de erro]** → Sanitizar/omitir URI e credenciais ao emitir o erro real no `stderr` e manter `Debug` redigido em `Config`.
- **[Service Worker interceptando `/api/*` ou `/config.json`]** → Garantir que o proxy Vercel e as rotas de API não fiquem em cache incorreto pelo Serwist/SPA fallback.

## Migration Plan

1. Criar branch/worktree a partir de `develop` (conforme `tasks.md` `## 0. Branch`).
2. Configurar `apps/api/Cargo.toml`, `apps/api/api/axum.rs`, `apps/api/vercel.json` e sanitização de log de erro MongoDB.
3. Configurar `apps/web/vercel.json` com rewrites `/api/:path*`, `/config.json` e fallback SPA.
4. Após finalizar toda a implementação, executar build/testes locais e revisão final.
5. Provisionar projetos `genova-choirmember-api` e `genova-choirmember-web` na Vercel com variáveis `Secret` e MongoDB Atlas liberado.
6. Validar smoke test em produção (`/api/health`, `/config.json`, login, sessão, `origin_guard` e carregamento da SPA).
7. **Rollback:** Reverter rewrites ou promover deployment anterior na Vercel; o stack local em `docker/compose.app.yml` permanece inalterado.
