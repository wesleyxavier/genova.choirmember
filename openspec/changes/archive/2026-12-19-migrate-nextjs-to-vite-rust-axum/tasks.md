# Tasks

> Regras: todo `git commit` e `git push` exige autorização explícita do usuário na conversa. Todo código em inglês. Rust e Node rodam por `docker compose`. Cada grupo termina com testes verdes executados na sessão atual e com commit + push.

## Estado em 2026-12-18 (sem push; os checkboxes abaixo seguem desmarcados até a conferência item a item)

**Verificado na sessão (testes rodados por mim):** `cargo test -p api` = 331 passando e `clippy` limpo na branch de integração (`6ab35f8`); Vitest = 223 passando e `npm run build` OK (antes dos merges de rotas); E2E de autenticação contra o Docker = 42 de 42; imagem e stack Docker sobem.

| Grupo | Estado | Evidência e lacuna |
|---|---|---|
| 0 | Feito | Worktree da feature criado, mais `-api`, `-web`, `-routes`, `-files` e `-disabled` (esta última não será juntada). |
| 1 | Parcial | `api-contract.md` escrito por subagente (23 rotas). Não conferi item a item. 1.3: as 10 rotas desativadas ficam fora; `ImportJobRepository` pendente. 1.4: o crate `mongodb` 3.11 tem `GridFsBucket` mas `open_download_stream` não aceita faixa de bytes (subagente leu o código-fonte); falta registrar em `design.md`. |
| 2 a 5 | Implementado e commitado na branch de integração | 132 testes de API verificados por mim. Navegador real não testado. |
| 6 e 7 | Implementado por subagentes e juntado | Testes verificados por mim em bloco. Front não testado contra essas rotas. |
| 8 | Parcial | `storage/usage` e `trash/purge` implementados. 8.2 fora da change. Bloqueio dos 300 MB não implementado (decisão pendente). |
| 9 a 12 | Implementado | 223 testes e build verificados por mim. Service worker, `session.worker.ts` e `SessionLockOverlay` nunca rodaram em navegador. |
| 13 | Parcial | `docker/Dockerfile`, `compose.app.yml`, `compose.e2e.yml`, `scripts/docker-up.ps1` e `.dockerignore` criados e testados, mas **sem commit**. Falta `.env.example` na raiz. |
| 14 | Parcial | 14.1: 223 testes. 14.2: specs antigos davam 0 de 43; camada de suporte trocada para o Mongo da stack (27018); paralelo e execução completa pendentes. 14.3 e 14.5: não feitos. |
| 15 e 16 | Não iniciados | Remover Next e Fly, README, `AGENTS.md`, MemoryGraph, merge de `origin/develop`, PR. |

**Comportamentos que os subagentes escolheram e aguardam confirmação do usuário:** `GET /api/auth/session` sem sessão devolve `401`; logout devolve `204`; upload acima de 10 MiB devolve `413`; tipo de arquivo inválido devolve `415` (o legado forçava o tipo); `Idempotency-Key` é obrigatório no upload de arquivo; `POST /api/songs` ignora o campo `files`; `DELETE` de `notices` e `presentations` e `PATCH /api/choir` foram criados com formato de resposta próprio; a PWA não sofre o bloqueio de 2 h sem rede; rotas desconhecidas vão para `/`.

**Decisões pendentes do usuário:** regra do teto de 300 MB (início em 80% ou 100%, significado de "mesmo tamanho", Lixeira e login liberados, status HTTP); `415` e allowlist.

**Em teste (2026-12-19):** a Inter usa os arquivos do Google Fonts (`latin` e `latin-ext`, hospedados no próprio app, sem CDN) em `apps/web/src/assets/fonts/google/`, no lugar de `Inter-Variable.ttf`, para comparar com o design. O `Inter-Variable.ttf` segue no repositório. Decisão final pendente.

**Decidido (2026-12-18):** a tela de login não mostra aviso sobre duração da sessão. `authPin.loginFooter` foi removido (parágrafo em `LoginPage.tsx`, 3 locales e `types.ts`). Desconectou, desconectou.

## 0. Branch

- [x] 0.1 **Criar o worktree da feature a partir de `develop`** (skill `openspec-worktree`)
  - **Comando:** `git worktree add worktrees/feature/migrate-nextjs-to-vite-rust-axum -b feature/migrate-nextjs-to-vite-rust-axum develop`
  - **Contexto:** regra global de workflow (`## 0. Branch`).
  - **Done:** `git worktree list` mostra `worktrees/feature/migrate-nextjs-to-vite-rust-axum` na branch `feature/migrate-nextjs-to-vite-rust-axum`.

---

## 1. Mapear o contrato atual (sem código novo)

- [ ] 1.1 **Documentar o contrato das 23 rotas (13 ativas e 10 desativadas) `/api/*`**
  - **O que fazer:** ler cada `route.ts` em `apps/web/src/app/api/**` e registrar método, rota, corpo, status, cabeçalhos e papel exigido em `openspec/changes/migrate-nextjs-to-vite-rust-axum/api-contract.md`.
  - **Contexto:** design D12 (teste de contrato) e Open Question sobre o contrato.
  - **Done:** o arquivo lista as 23 rotas, e as de Google Drive e Dropbox aparecem como "desativadas".
- [ ] 1.2 **Mapear os documentos e índices do MongoDB**
  - **O que fazer:** ler os 7 `mongodb-*.repository.ts` e `mongodb.client.ts` e anotar coleção, campos, tipos e índices em `api-contract.md`.
  - **Contexto:** design, risco "documentos com formato desconhecido".
  - **Done:** cada repositório tem a lista de campos e de índices, e os nomes batem com o código.
- [ ] 1.3 **Ler o fluxo de importação e fechar as Open Questions**
  - **O que fazer:** ler `run-import-job.usecase.ts`, `mongodb-import-job.repository.ts` e `api/import/**`, e perguntar ao usuário o destino de `/api/import/google-drive`.
  - **Done:** `api-contract.md` registra a decisão do usuário e o que migra para a API.
- [ ] 1.4 **Confirmar suporte a GridFS no driver Rust**
  - **O que fazer:** conferir na documentação da versão estável do crate `mongodb` o suporte a GridFS e streaming.
  - **Done:** a versão escolhida e a API de GridFS ficam registradas em `design.md` (Open Question resolvida).
- [ ] 1.5 **Commit + push do grupo 1** (com autorização)
  - **Comando:** `git add openspec && git commit -m "docs: map api contract and mongodb schema" && git push`
  - **Done:** `git log --oneline -1` mostra o commit.

---

## 2. Workspace Cargo e esqueleto da API

- [ ] 2.1 **Criar `Cargo.toml` da raiz**
  - **Em:** `Cargo.toml`
  - **Conteúdo:** `[workspace] resolver = "2" members = ["apps/api"] exclude = ["crates/opus-wasm", "worker"]`.
  - **Done:** `cargo metadata` lista só `api`.
- [ ] 2.2 **Criar o crate `apps/api` com os módulos `domain`, `application`, `infrastructure`, `presentation`, `di`, `config`**
  - **Dependências:** `axum`, `tokio`, `tower`, `tower-http`, `serde`, `mongodb`, `thiserror`, `tracing`, `subtle`, `sha2`, `hmac`, `rand`, `uuid`, `time`.
  - **Done:** `cargo build -p api` passa dentro do Docker.
- [ ] 2.3 **Implementar `config.rs`**
  - **O que fazer:** ler `PORT`, `MONGODB_URI`, `APP_URL`, `CORS_ALLOWED_ORIGINS`, `SESSION_SECRET`, `REGENTE_*`, `CORALISTA_*`, `MAX_SESSIONS_PER_ACCOUNT`, `DEFAULT_CORAL_SLUG`. Falhar se `SESSION_SECRET` for ausente ou curto.
  - **Contexto:** specs `session-lifecycle` e `container-packaging`; UC-10.
  - **Done:** testes unit cobrem `SESSION_SECRET` curto, `APP_URL` `https` e CORS vazio.
- [ ] 2.4 **Montar o servidor único**
  - **O que fazer:** `Router` com `/api` (fallback `404` JSON), `GET /config.json`, `ServeDir("dist")` com fallback SPA e `.wasm` como `application/wasm`.
  - **Contexto:** design D9; UC-07.
  - **Done:** testes funcionais cobrem `/repertorio` (`200` HTML), `/api/nao-existe` (`404` JSON), `/wasm/opus_encoder.wasm` e `/config.json` sem segredo.
- [ ] 2.5 **Commit + push do grupo 2** (com autorização)
  - **Done:** `cargo test -p api` verde, commit e push feitos.

---

## 3. Camada de segurança HTTP

- [ ] 3.1 **Cabeçalhos de segurança e CSP** (`presentation/middleware/security_headers.rs`)
  - **Done:** teste confirma `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, CSP com `'wasm-unsafe-eval'` e HSTS só com `APP_URL` `https`.
- [ ] 3.2 **Validação de `Origin` e `Referer`** (`presentation/middleware/origin_guard.rs`)
  - **Contexto:** spec `api-security-and-idempotency`; UC-12.
  - **Done:** `POST` com `Origin: https://evil.example` responde `403`, e `Origin` igual a `APP_URL` passa.
- [ ] 3.3 **CORS por allowlist** (`tower_http::cors`)
  - **Done:** com `CORS_ALLOWED_ORIGINS` vazia nenhum cabeçalho CORS sai, e com origem listada sai `Allow-Origin` exato com `Allow-Credentials`.
- [ ] 3.4 **Limites de corpo e validação de JSON tipado**
  - **O que fazer:** limite por rota, `deny_unknown_fields` e rejeição de chaves com `$` ou `.`.
  - **Done:** `{"pin":{"$ne":""}}` responde `400`, e PDF de 11 MB responde `413`.
- [ ] 3.5 **Mapeamento de erros sem vazamento** (`presentation/error.rs`)
  - **Done:** falha do MongoDB responde `500` genérico, e os logs não contêm senha, cookie nem segredo.
- [ ] 3.6 **Commit + push do grupo 3** (com autorização)
  - **Done:** testes do grupo verdes, commit e push feitos.

---

## 4. Sessão, login e papel (UC-01 a UC-05)

- [ ] 4.1 **Domínio da sessão** (`domain/session.rs`, `application/session.rs`)
  - **O que fazer:** entidades, `Clock`, regras de 15 min (web), 30 dias e renovação com 5 dias ou menos (PWA), teto por conta.
  - **Done:** unit cobre 10, 15 e 16 min, e 4, 5, 6 e 20 dias, e o limite inclusivo.
- [ ] 4.2 **`SessionRepository` MongoDB**
  - **O que fazer:** guardar `HMAC-SHA256(id, SESSION_SECRET)`, índice único `(email, device_id)`, índice TTL em `expires_at`, renovação atômica.
  - **Done:** integração (Testcontainers) comprova que o banco não guarda o cookie em claro e que duas renovações simultâneas atualizam uma vez.
- [ ] 4.3 **Rate limit por `(IP, e-mail)`** (`RateLimitStore` MongoDB com TTL)
  - **Done:** unit e integração: 5 falhas bloqueiam o par por 1 min, e outro IP com o mesmo e-mail entra.
- [ ] 4.4 **`POST /api/auth/login`**
  - **O que fazer:** validar `Origin`, bloqueio, credenciais em tempo constante (`REGENTE_*` e `CORALISTA_*`), `client_mode`, `device_id` (UUID v4), revogar a sessão anterior do mesmo `device_id`, criar a nova e definir `coral_session`.
  - **Done:** funcional cobre `200`, `401`, `429`, `403`, `400` (JSON inválido, `client_mode`, `device_id`, operador NoSQL).
- [ ] 4.5 **`GET /api/auth/session`, `GET /api/auth/mode` e `POST /api/auth/logout`**
  - **Done:** funcional cobre `401` após 16 min na web, renovação aos 4 e 5 dias na PWA, `expiresAt` inalterado aos 6 dias, logout `204` repetível.
- [ ] 4.6 **Extractors `AuthenticatedSession` e `RequireConductor`**
  - **O que fazer:** `401` sem sessão, `403` para corista, expirar `choirmember_regente_session`.
  - **Done:** funcional: corista em `POST /api/songs` recebe `403`, e só o cookie antigo recebe `401` com `Set-Cookie` de expiração.
- [ ] 4.7 **Commit + push do grupo 4** (com autorização)
  - **Done:** `cargo test -p api` verde, commit e push feitos.

---

## 5. Idempotência (UC-11)

- [ ] 5.1 **`IdempotencyStore` MongoDB e middleware**
  - **O que fazer:** estados `in_progress` e `done`, índice único `(userId, rota, chave)`, TTL de 24 h, `422` para corpo diferente, `409` para concorrência.
  - **Done:** integração: dois `POST` simultâneos com a mesma chave criam um registro.
- [ ] 5.2 **Aplicar o middleware aos `POST` de criação** (`songs`, `presentations`, `notices`, `import`, upload)
  - **Done:** funcional: repetir `POST /api/songs` com a mesma chave devolve a mesma resposta e há 1 música.
- [ ] 5.3 **Commit + push do grupo 5** (com autorização)

---

## 6. Dados: songs, presentations, choir, notices

- [ ] 6.1 **Domínio e repositórios MongoDB** (`song`, `presentation`, `choir`, `notice`) conforme `api-contract.md`
  - **Done:** integração lê e grava documentos no formato atual do banco.
- [ ] 6.2 **Use cases e handlers de `songs` e `songs/:id/files`**
  - **Done:** contrato igual ao app Next.js (teste de contrato) e papel aplicado por `RequireConductor`.
- [ ] 6.3 **Use cases e handlers de `presentations`, `choir` e `notices`**
  - **Done:** idem 6.2.
- [ ] 6.4 **Commit + push do grupo 6** (com autorização)

---

## 7. Arquivos GridFS (UC-06)

- [ ] 7.1 **`IFileStore` e `GridFsFileStore`** (`put`, `open(range)`, `delete`, `usage`)
  - **Done:** integração com GridFS real devolve os bytes exatos para um `Range` no meio de um PDF de 1 MB.
- [ ] 7.2 **`GET /api/files/:key` com `Range`**
  - **O que fazer:** validar a chave (24 hex), aplicar acesso por papel, `200`, `206`, `416`, cabeçalhos e resposta `401` igual para bloqueado e inexistente.
  - **Done:** funcional cobre `0-99`, `-50`, `2000-` e a chave `abc`.
- [ ] 7.3 **Upload e anexo de arquivo (`attach-song-file`)**
  - **O que fazer:** limite de 10 MB para PDF, validação de tipo, nome sanitizado.
  - **Done:** `413` para 11 MB e nome `../../x.pdf` rejeitado ou sanitizado.
- [ ] 7.4 **Commit + push do grupo 7** (com autorização)

---

## 8. Storage, import e lixeira

- [ ] 8.1 **Rota `storage/usage`** conforme `api-contract.md`
  - **Done:** contrato igual ao atual (`{totalBytes}`), mais `limitBytes` e `warnPercent` lidos do ambiente. O bloqueio dos 300 MB depende de decisão pendente do usuário.
- [ ] 8.2 **As 10 rotas desativadas ficam FORA desta change** (decisão do usuário, 2026-12-18: "não migra, eu faço por fora"): `drive/callback`, `drive/connect`, `drive/connection`, `import/google-drive`, `storage/download`, `storage/dropbox/upload`, `storage/folder`, `storage/google-drive/upload`, `storage/list`, `storage/providers`
  - **O que fazer:** nada nesta change. O Rust não as registra, e o fallback de `/api` desconhecido responde `404`.
  - **Done:** o fallback responde `404` para esses caminhos (teste de API).
  - **Observação:** o frontend ainda chama 6 delas (`storage/providers`, `list`, `folder`, `download` e os dois `upload`) e recebe `404`, como no Next. Um stub já foi escrito e testado em `...-disabled` (142 testes); não foi juntado.
  - **Pendente:** `ImportJobRepository` (sem rota no legado) segue à espera da decisão da tarefa 1.3.
- [ ] 8.3 **`trash/purge`**
  - **Done:** só regente executa, e a purga remove os arquivos do GridFS.
- [ ] 8.4 **Commit + push do grupo 8** (com autorização)

---

## 9. Frontend: scaffold Vite

- [ ] 9.1 **Criar o projeto Vite em `apps/web`** (`vite`, `@vitejs/plugin-react`, `react-router`, Tailwind 4 via plugin do Vite)
  - **Done:** `npm run build` gera `dist/index.html`, e nenhum arquivo de `src` importa `next`.
- [ ] 9.2 **Estrutura em camadas** (`domain`, `application`, `infrastructure`, `presentation`, `di`) e Atomic Design
  - **O que fazer:** mover `src/client/**` e `src/shared/**` para as camadas novas, com nomes em inglês.
  - **Done:** regra de dependência verificada (camada interna não importa externa).
- [ ] 9.3 **Carregar `/config.json` na inicialização** (`infrastructure/config/runtime-config.ts`)
  - **Done:** unit: `apiBaseUrl` vazio usa a mesma origem, e a falha cai em mesma origem com aviso.
- [ ] 9.4 **Fontes por `@font-face`, `index.html`, tema e manifest estático**
  - **Done:** as duas fontes carregam de arquivo local, e o manifest tem nome, `start_url`, `display` e ícones.
- [ ] 9.5 **Commit + push do grupo 9** (com autorização)

---

## 10. Frontend: rotas e telas

- [ ] 10.1 **React Router com as 17 rotas atuais e o guard de UX**
  - **O que fazer:** trocar `next/link` e `next/navigation`, redirecionar por papel e `next` seguro.
  - **Done:** unit: guard manda o visitante a `/entrar?next=...` e o corista de `/lixeira` a `/`.
- [ ] 10.2 **Migrar as páginas e os organisms** sem mudar o visual
  - **Done:** nenhuma página importa `next`, e os screenshots desktop e mobile batem com os atuais.
- [ ] 10.3 **Repositórios HTTP com `Idempotency-Key` nos `POST` de criação**
  - **Done:** unit: dois envios da mesma criação usam a mesma chave.
- [ ] 10.4 **Commit + push do grupo 10** (com autorização)

---

## 11. Frontend: sessão por aparelho (UC-01, UC-03, UC-04)

- [ ] 11.1 **`device-id` e `client-mode`** (`infrastructure/session/`)
  - **Done:** unit: UUID v4 gerado uma vez e reutilizado, e `standalone` vira `pwa_standalone`.
- [ ] 11.2 **Tela `/entrar`**: rótulo "Senha" (3 idiomas), `client_mode` e `device_id` no corpo, faixa `SessionExpiredNotice` com `?expired=1`
  - **Done:** unit: faixa aparece só com `?expired=1`, e `429` mostra a contagem.
- [ ] 11.3 **`session.worker.ts`**
  - **O que fazer:** validar por ação do usuário, tratar `401`, `renewed`, falha de rede e marcar `pendingLogout` após 2 h sem validar.
  - **Done:** unit cobre `ok`, `expired`, falha de rede (30 min e mais de 2 h) e renovação.
- [ ] 11.4 **`SessionLockOverlay`** (padrão do `ConfirmDialog`, sem fechar por `Esc`)
  - **Done:** unit: tentar de novo chama `logout` e vai para `/entrar?expired=1`.
- [ ] 11.5 **Commit + push do grupo 11** (com autorização)

---

## 12. Frontend: PWA, offline e áudio (UC-08, UC-09)

- [ ] 12.1 **`vite-plugin-pwa` em `injectManifest`** com o `sw.ts` atual, `/api/*` em `NetworkOnly` e precache da casca
  - **Done:** unit: URL `/api/songs` usa `NetworkOnly`.
- [ ] 12.2 **Remover os caches de página e RSC** (`CHORISTER_PAGES_CACHE`, `CHORISTER_RSC_CACHE`) e manter `SONG_FILES_CACHE`
  - **Done:** `ChoristerOfflineSync` sincroniza só arquivos, com testes unit atualizados.
- [ ] 12.3 **Mover `opus-encoder.worker.ts`** para `src/infrastructure/workers/` e servir `public/wasm/opus_encoder.wasm`
  - **Done:** unit: limita 96 kbps, falha com mensagem que nomeia o caminho se o `.wasm` faltar, cancela por `AbortSignal`.
- [ ] 12.4 **Commit + push do grupo 12** (com autorização)

---

## 13. Container e ambiente local (UC-10)

- [ ] 13.1 **`Dockerfile` multi-stage** (`web-builder`, `api-builder`, runtime com `ca-certificates`) e `.dockerignore`
  - **Done:** a imagem contém `./api` e `./dist`, e não contém `.env`, `node_modules` nem `target`.
- [ ] 13.2 **`docker-compose.yml`** com `mongo:7` e o app em `3001:8080`, lendo `.env` da raiz
  - **Done:** `docker compose up --build` serve a SPA em `http://localhost:3001` e `GET /api/auth/session` na mesma origem.
- [ ] 13.3 **Mover `.env.example` para a raiz** com `APP_URL`, `CORS_ALLOWED_ORIGINS`, `SESSION_SECRET`, `REGENTE_*`, `CORALISTA_*`, `MAX_SESSIONS_PER_ACCOUNT`, `MONGODB_URI`, `DEFAULT_CORAL_SLUG`
  - **Done:** nenhum segredo real no arquivo, e mudar `APP_URL` só exige reiniciar o container.
- [ ] 13.4 **Commit + push do grupo 13** (com autorização)

---

## 14. Testes

- [ ] 14.1 **Migrar os specs Vitest** para a estrutura nova
  - **Done:** `npm test` verde.
- [ ] 14.2 **Migrar os 12 specs Playwright** para a stack Docker, **em paralelo**, com capturas desktop e mobile
  - **O que fazer:** `globalSetup` do Playwright sobe 1 Mongo (Testcontainers) e N instâncias da API, uma por worker (`E2E_WORKERS`, `E2E_BASE_PORT + TEST_PARALLEL_INDEX`), cada uma com o banco `choirmember_e2e_w{N}`. Os helpers de `e2e/support/app.ts` nunca conectam na porta 27017 nem no banco `choirmember`. Specs com dependência de ordem entre testes precisam ser ajustados.
  - **Done:** E2E verde em paralelo (`E2E_WORKERS` > 1), e os cenários de login, papel, offline e sessão expirada dos UC-01 a UC-08 estão cobertos.
  - **Registro:** o requisito de E2E paralelo já constava no `AGENTS.md` (Stack) e não estava nesta change até 2026-12-18.
- [ ] 14.3 **E2E de relógio** para 15 min na web e 5 dias na PWA
  - **Done:** cenários do UC-03 e UC-04 verdes.
- [ ] 14.4 **Testes de segurança** (UC-12) e de idempotência (UC-11) no Rust
  - **Done:** `cargo test -p api` verde com os cenários dos dois UCs.
- [ ] 14.5 **Verificar a cobertura mínima de 80% dos casos de uso** e registrar o resultado
  - **Done:** relatório lista os UCs e seus testes.
- [ ] 14.6 **Commit + push do grupo 14** (com autorização)

---

## 15. Remoção do Next.js e documentação

- [x] 15.1 **Remover `next`, `@serwist/next`, `iron-session`, `src/app/api`, `src/server`, `src/middleware.ts`, `next.config.ts`, `fly.toml` e o workflow de deploy no Fly.io**
  - **Verificado 2026-12-19:** removidos `src/app`, `src/server`, `middleware.ts`, `next.config.ts`, `fly.toml`, Dockerfile Next, `deploy-fly.yml` e `docker-compose.yml` da raiz; deps `next`, `@serwist/next` e `iron-session` fora; `grep "from \"next"` vazio; `npm run build` e `npm test` (223) verdes. `serwist` ficou (o service worker novo usa). `pnpm-lock.yaml` da raiz segue desatualizado.
  - **Done:** `grep -r "from \"next" apps/web/src` não encontra nada, e o build passa.
- [x] 15.2 **Atualizar `README.md` e `AGENTS.md`** (stack, comandos, regras, remoção de Supabase e Fly.io) e o `MemoryGraph`
  - **Done:** os comandos da tabela do AGENTS.md rodam como descritos.
- [x] 15.3 **Rodar `graphify update .`** antes do commit
  - **Done:** `graphify-out/` atualizado, sem pular o hook de pré-commit.
- [ ] 15.4 **Commit + push do grupo 15** (com autorização)

---

## 16. Pré-PR

- [x] 16.1 **`git fetch` e `git merge origin/develop`** na branch da feature, resolver conflitos
  - **Verificado 2026-12-19:** `git fetch` feito; `origin/develop` não tem commit fora da branch (0 à frente, 9 atrás). Merge sem efeito.
  - **Done:** merge concluído sem conflito pendente.
- [ ] 16.2 **Reexecutar todos os testes** (Vitest, `cargo test`, Playwright) após o merge
  - **Done:** tudo verde na sessão atual.
- [ ] 16.3 **Arquivar o change** (`/openspec-archive-change`), antes de gerar o PR
  - **Done:** o change aparece em `openspec/changes/archive/`.

---

## Final. PR

- [ ] Final.1 **Commit final, push e Pull Request** de `feature/migrate-nextjs-to-vite-rust-axum` para `develop`
  - **Observação:** só com autorização explícita do usuário. Criar o PR pelo MCP (`GitHub`, remoto `wesleyxavier`; o `azure-repos` está sem conexão). Solicitar revisão e aguardar aprovação.
  - **Done:** o PR existe, com testes verdes e o aviso de qualquer pendência.
