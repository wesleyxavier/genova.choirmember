# Tasks

> Execução: Executor `Gemini Helium (Medium)` (novo subagente por tarefa) e Revisor `Gemini Helium (High)` (novo subagente ao final).
> Regra de testes: executar a suíte de testes **somente após finalizar toda a implementação** (Grupo 4).
> Autorização: nunca executar `git commit`, `git push` ou criação de PR sem confirmação explícita do usuário.

## 0. Branch

- [ ] 0.1 Criar worktree em `{workspace}/worktrees/feature-deploy-vercel-two-projects-no-docker` com branch `feature/deploy-vercel-two-projects-no-docker` baseada em `develop` (skill `openspec-worktree`) e validar o branch ativo com `git status`.

## 1. Backend Serverless Rust/Axum (`apps/api`)

- [ ] 1.1 Atualizar `apps/api/Cargo.toml` standalone adicionando `vercel_runtime` v2 com `features = ["axum"]` e mantendo o target binário `src/main.rs` intacto para Docker/dev local; verificar sintaxe e resolução do manifesto.
- [ ] 1.2 Criar entrypoint serverless `apps/api/api/axum.rs` reutilizando `api::config::Config`, `api::infrastructure::mongo`, `api::di::AppState` e `build_router_with` (com rotas de catálogo e arquivos) e reaproveitamento de estado em invocações quentes; verificar existência e coerência com os exports de `api::`.
- [ ] 1.3 Garantir em `apps/api/src/infrastructure/mongo/mod.rs` e no entrypoint serverless que `connect_timeout` e `server_selection_timeout` permaneçam em `5s` e que falhas de conexão sejam registradas no `stderr` sem vazar `MONGODB_URI` nem credenciais; verificar ausência de interpolação da URI em mensagens de erro/log.
- [ ] 1.4 Criar `apps/api/vercel.json` configurando a função Rust `api/axum.rs`, rotas e duração máxima compatível com Vercel Hobby (`300 s` com Fluid Compute); verificar JSON válido e alinhamento com `apps/api/api/axum.rs`.
- [ ] 1.5 Ao final do Grupo 1, solicitar autorização explícita do usuário para `git commit` e `git push` do progresso.

## 2. Frontend SPA/PWA Estática e Proxy Mesma Origem (`apps/web`)

- [ ] 2.1 Criar `apps/web/vercel.json` com rewrites de mesma origem (`/api/:path*` e `/config.json` -> URL pública do projeto `genova-choirmember-api`) e fallback SPA (`/(.*)` -> `/index.html`); verificar JSON válido e ordem correta das regras antes do fallback.
- [ ] 2.2 Conferir que `apps/web/vite.config.ts` (Serwist `injectManifest`) e o carregamento de `/config.json` e `/api/*` não entram em conflito com o proxy de mesma origem nem com o fallback SPA; registrar qualquer ajuste necessário sem alterar `migrar/`.
- [ ] 2.3 Ao final do Grupo 2, solicitar autorização explícita do usuário para `git commit` e `git push` do progresso.

## 3. Configuração Vercel, MongoDB Atlas e Documentação

- [ ] 3.1 Documentar e validar o checklist de provisionamento dos 2 projetos na Vercel (`genova-choirmember-api` com `rootDirectory: apps/api` e `genova-choirmember-web` com `rootDirectory: apps/web`) sem Docker, mantendo `docker/compose.app.yml` exclusivo para dev local; verificar coerência com `./migrar/00-PRD-migracao.md` sem alterar `migrar/`.
- [ ] 3.2 Configurar/validar na Vercel as variáveis `Secret` (`sensitive`) em MAIÚSCULAS no projeto da API (`MONGODB_URI`, `SESSION_SECRET`, `REGENTE_EMAIL`, `REGENTE_PIN`, `CORALISTA_EMAIL`, `CORALISTA_PIN`, `APP_URL` apontando para a URL pública do Frontend ou incluída em `CORS_ALLOWED_ORIGINS`) e o MongoDB Atlas com TLS e `0.0.0.0/0` (ou Static IP) em Network Access; verificar presença das chaves sem expor valores secretos.
- [ ] 3.3 Registrar explicitamente os limites do plano Vercel Hobby (`300 s` Fluid Compute e `4.5 MB` de payload request/response) e a restrição conhecida de PDFs entre `4.5 MB` e `10 MB` (evolução futura via Signed URLs em Object Storage atrás de `FileStore`).
- [ ] 3.4 Ao final do Grupo 3, solicitar autorização explícita do usuário para `git commit` e `git push` do progresso.

## 4. Testes Finais e Revisão

- [ ] 4.1 Executar build e testes unitários/integração aplicáveis de `apps/api` (`cargo test` / verificação de compilação de `api/axum.rs`) **apenas após concluir os Grupos 1 a 3** e confirmar resultado verde na sessão atual.
- [ ] 4.2 Executar build e testes unitários de `apps/web` (`pnpm --filter web build` e `pnpm --filter web test`) e testes E2E aplicáveis (`pnpm --filter web test:e2e`), confirmando resultado verde na sessão atual.
- [ ] 4.3 Executar smoke test do deploy na Vercel (quando publicado): `/api/health`, `/config.json`, `POST /api/auth/login` com cookie `coral_session` (`HttpOnly; SameSite=Lax; Secure`), bloqueio HTTP `403` para origem inválida e ausência de `MONGODB_URI` nos logs.
- [ ] 4.4 Acionar novo subagente Revisor (`Gemini Helium (High)`) para revisão final do diff, segurança (`origin_guard`, segredos, logs) e aderência às specs; resolver eventuais apontamentos antes do PR.

## 5. Pré-PR

- [ ] 5.1 Atualizar `README.md`, `AGENTS.md` e `MemoryGraph` com a decisão arquitetural dos 2 projetos Vercel sem Docker, variáveis em MAIÚSCULAS e limites do plano Hobby.
- [ ] 5.2 Executar `git fetch` e `git merge origin/develop` na branch `feature/deploy-vercel-two-projects-no-docker`, resolver conflitos se houver e re-executar os testes aplicáveis confirmando resultado verde.

## 6. Final (PR)

- [ ] 6.1 Solicitar autorização explícita do usuário, executar `git commit` final, `git push` e criar PR de `feature/deploy-vercel-two-projects-no-docker` para `develop` via MCP.

## Workflow follow-up

- Arquivar a change `deploy-vercel-two-projects-no-docker` (`/openspec-archive-change`) após revisão e antes do PR final, conforme `openspec/config.yaml`.
- Verificar o resultado arquivado em `openspec/specs/vercel-deployment/spec.md`.
- Remover o worktree após o merge em `develop`.
