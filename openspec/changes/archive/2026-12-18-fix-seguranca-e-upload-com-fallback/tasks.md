# Tasks

Cada `commit`, `push` e PR exige autorização explícita do usuário no momento da execução.

## 0. Branch

- [x] 0.1 Criar worktree `{workspace}/worktrees/feature/fix-seguranca-e-upload-com-fallback` a partir de `develop` (skill `openspec-worktree`)
- [x] 0.2 Subir o Mongo local (`docker compose up -d mongo`) e registrar o resultado atual de `pnpm --filter web test` e `pnpm --filter web test:e2e` (referência: 76/76 unit; e2e 26 passam e 20 falham)

## 1. Storage em arquitetura limpa

- [x] 1.1 Criar `IFileStore` em `apps/web/src/server/domain/interfaces/` (design D1)
- [x] 1.2 Implementar `GridFsFileStore` em `apps/web/src/server/infrastructure/storage/` com teste de integração: put, get com bytes idênticos, delete, delete repetido
- [x] 1.3 Criar `AttachSongFile`, `GetSongFile` e `PurgeSong` em `apps/web/src/server/application/use-cases/files/` com testes unitários dos fluxos de falha (UC-01, UC-04)
- [x] 1.4 Adicionar ao repositório de músicas o vínculo atômico de arquivo, com teste de integração de dois envios simultâneos (design D3)
- [x] 1.5 Registrar `GridFsFileStore` e os use cases em `apps/web/src/server/di/`
- [x] 1.6 Testes verdes; commit + push do grupo (pedir autorização)

## 2. Upload e download

- [x] 2.1 Criar `POST /api/songs/:id/files` e `GET /api/files/:key`, ambas com sessão de regente, com testes de 401, 404 e sucesso
- [x] 2.2 Fazer `POST /api/songs` ignorar `files` em atualização
- [x] 2.3 Trocar `uploadBlobToStorage` em `apps/web/src/app/biblioteca/[id]/page.tsx` pela rota nova, mostrando o erro quando falhar
- [x] 2.4 Trocar abrir, baixar e tocar arquivo (Biblioteca e `ManageScreen`) pelo `GET /api/files/:key`
- [x] 2.5 E2E: enviar PDF, recarregar, abrir
- [x] 2.6 Testes verdes; commit + push do grupo (pedir autorização)

## 3. Importação de pasta local

- [x] 3.1 Guardar o conteúdo dos arquivos do job no IndexedDB ao escolher a pasta (design D5)
- [x] 3.2 Reescrever `apps/web/src/app/importar/[jobId]/progresso/page.tsx` para converter e enviar arquivo por arquivo, marcando `done` só após confirmação do BFF
- [x] 3.3 Implementar idempotência por id de arquivo do job e a ação "Tentar de novo"
- [x] 3.4 Cobrir com testes: música nova, soma à existente, mesmo naipe, falha parcial, nova tentativa sem duplicar (UC-02)
- [x] 3.5 Testes verdes; commit + push do grupo (pedir autorização)

## 4. Exclusão definitiva

- [x] 4.1 Fazer `apps/web/src/app/api/trash/purge/route.ts` delegar para `PurgeSong`, incluindo arquivos inativos
- [x] 4.2 Mostrar o erro na Lixeira quando a exclusão falhar
- [x] 4.3 Testes verdes; commit + push do grupo (pedir autorização)

## 5. Desativar Google Drive e Dropbox

- [x] 5.1 Fazer `/api/drive/*`, `/api/import/google-drive` e `/api/storage/*` responderem 404, sem chamada externa
- [x] 5.2 Remover da UI: cards Drive e Dropbox do Importar, `/importar/drive`, seletor de provedor e conexão em Configurações, explorador de pastas, sincronização no Repertório
- [x] 5.3 Atualizar ou remover os testes unitários e E2E que dependem de Drive, Dropbox ou stub de `/api/storage/*`
- [x] 5.4 Testes verdes; commit + push do grupo (pedir autorização)

## 6. Segurança

- [x] 6.1 Trocar a chave do bloqueio do PIN por uma chave fixa do servidor em `apps/web/src/lib/auth/regente.ts` e nas rotas de auth, com teste de `X-Forwarded-For` rotativo
- [x] 6.2 Fazer apresentação nova nascer com `published: false` e excluir status `preparacao` da listagem do coralista; conferir que a UI de publicar continua funcionando
- [x] 6.3 E2E do UC-06
- [x] 6.4 Testes verdes; commit + push do grupo (pedir autorização)

## 7. Testes

- [x] 7.1 Rodar `tsc --noEmit`, `pnpm --filter web test` e `pnpm --filter web test:e2e` na sessão atual, com o Mongo local
- [x] 7.2 Capturar screenshots E2E desktop e mobile das telas alteradas
- [x] 7.3 Comparar as falhas de E2E com a referência da task 0.2 e corrigir as causadas por esta change; listar ao usuário as que restarem
- [x] 7.4 Atualizar para o header do design novo os testes UC-01 (`etapa1.spec.ts`) e do header (`settings-and-tabs.spec.ts`), e corrigir o nome do coral no header, que mudava por tela desde o `d195391`
- [x] 7.5 Remover o requisito do botão `+ Mais músicas` (spec e E2E) e registrar no `AGENTS.md` o seletor de idioma no menu do avatar

## 7A. Coralista: ouvir e baixar (mantido por decisão do usuário)

- [x] 7A.1 `GET /api/files/:key`: liberar ao coralista os arquivos ativos de músicas ativas; manter o resto bloqueado
- [x] 7A.2 Servir do GridFS em stream, com `Range` (206)
- [x] 7A.3 Player, abrir PDF e baixar no modal da música do coralista, com todos os naipes
- [x] 7A.4 Download automático, no browser, dos arquivos de apresentações ativas e músicas avulsas ativas
- [x] 7A.5 Música não baixada: baixar ao clicar para ouvir, tocando durante o download
- [x] 7A.6 PRD: trocar "PDF e o áudio do naipe atual" por download de qualquer naipe
- [x] 7A.7 E2E: ouvir, baixar outro naipe, offline, `Range` e música não publicada bloqueada
- [x] 7A.8 `sw.ts`: criar a regra de cache offline para os arquivos de `/api/files`

## 7B. Remover Supabase

- [x] 7B.1 Remover `@supabase/supabase-js` do `package.json` e dos lockfiles
- [x] 7B.2 Remover do `sw.ts` a regra de cache que aponta para URLs do Supabase
- [x] 7B.3 Remover Supabase do teste `storage-configurator.service.spec.ts`, do `AGENTS.md`, do `README.md`, do PRD e das specs
- [x] 7B.4 Rodar typecheck, unitários, build e E2E

## 7C. Dashboard e Identidade Visual Estilo B (PRD v7 seção 5)

- [x] 7C.1 Corrigir erros TypeScript de `data.choir.voices` opcional em `HomeConductorAside.tsx`, `HomeChoristerView.tsx` e `HomeConductorView.tsx`
- [x] 7C.2 Corrigir `HomeChoristerCards.tsx`: texto `Próxima apresentação` em branco/claro sobre `#2F7D5B` (nunca verde sobre verde) e remover estilo de botão destacado em `Ver as músicas` (conforme HTML de referência)
- [x] 7C.3 Adicionar barra de progresso sobre 300 MB no card `Armazenamento` de `HomeConductorAside.tsx`
- [x] 7C.4 Trocar badge `Em preparação` de âmbar/amarelo para cinza neutro (`#F1F2F1`/`#4B5563`) em toda a UI (sem laranja/dourado/âmbar)
- [x] 7C.5 Limpar `SettingsScreen.tsx` e `i18n`: remover texto residual "provedor de armazenamento global" e exibir nomes completos dos idiomas (`Português (Brasil)`, `English`, `Español`) no seletor de Configurações e menu do avatar
- [x] 7C.6 Garantir `OFL-FredokaOne.txt` em `apps/web/src/app/fonts/` e docs v7 (`PRD.md`, `hierarquia-coral-jardim-alvorada.md`, `casos-de-uso-e2e-etapa-1.md`, `fontes-coral.md`) em `docs/`

## 7D. E2E com Testcontainers e paralelismo

- [x] 7D.1 Runner sobe `mongo:7` via `@testcontainers/mongodb` e um `next start` por worker
- [x] 7D.2 `playwright.config.ts`: porta e database por `TEST_PARALLEL_INDEX`
- [x] 7D.3 Documentar Testcontainers e paralelismo (`run-e2e.mjs`, `E2E_WORKERS`, `E2E_BASE_PORT`, `E2E_SKIP_BUILD`) em `README.md` e `AGENTS.md` e deixar a suíte E2E completa verde em paralelo

## 7E. Alinhamento completo ao PRD v7 (nesta change)

- [x] 7E.1 Auth & Sessão (`/entrar` + `REGENTE_EMAIL` + `REGENTE_PIN` + `Fly-Client-IP` fallback): atualizar `regente.ts` (`getClientIp()` com `Fly-Client-IP` -> fallback fixo; `role` + `mode` na sessão; validação de `REGENTE_EMAIL` + `REGENTE_PIN` com `timingSafeEqual`; `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/mode`, `POST /api/auth/logout`; atualizar `.env.example`)
- [x] 7E.2 Proteção 401/403 em todas as rotas e páginas: `requireSession()` (401) em todas as rotas de leitura (`GET /api/choir`, `GET /api/songs`, `GET /api/presentations`, `GET /api/notices`, `GET /api/files/:key`) e `requireConductorSession()` retornando `403` quando `mode === "chorister"` ou `role !== "conductor"`; redirecionar páginas sem sessão para `/entrar` e rotas exclusivas de regente no modo coralista para `/`
- [x] 7E.3 Tela cheia `/entrar` (R16/C0) + `C1` (`/bem-vindo` só escolha de naipe pós-login, sem nome) + `C6` (menu do avatar no modo coralista com troca de naipe, troca de modo só para `role === "conductor"`, idioma e Sair)
- [x] 7E.4 Apresentações multi-datas (`dates[]`, mínimo 1, só dia YYYY-MM-DD), período ativo (`activeFrom`/`activeUntil` horário de Brasília até 23:59:59, sem cron, badge `Agendada para dd/mm`) e `findNextPresentation` atualizado; atualizar modal `PresentationFormModal` e `/apresentacoes/[id]`
- [x] 7E.5 Músicas liberadas soltas (`R3b` em `/apresentacoes`) e `status: "disponivel" | "ativa"` com `activeFrom`/`activeUntil` e `Repertório > Todas as músicas`
- [x] 7E.6 Atualizar e ampliar testes unitários (Vitest) e E2E (Playwright: `ACC-*`, `API-*`, `MEN-*`, `REG-*`, `PER-*`, `COR-*`, `VIS-*`, `PLAY-*`, screenshots desktop e mobile) e garantir `tsc --noEmit`, Vitest e E2E 100% verdes em paralelo

## 7F. Reorganização de pastas (`client` / `server` / `shared`)

- [x] 7F.1 Mover `apps/web/src/domain/` e `apps/web/src/types/` para `apps/web/src/shared/` (`shared/domain/`, `shared/types/`) e atualizar imports
- [x] 7F.2 Mover `presentation/`, `application/`, `di/`, `infrastructure/`, `i18n/` e `components/IconsSvg.tsx` de `apps/web/src/` para `apps/web/src/client/`, mantendo `src/app/` apenas com rotas/páginas/assets Next.js e `src/app/api/`
- [x] 7F.3 Mover `apps/web/src/lib/auth/` para `apps/web/src/server/auth/`, mantendo `src/middleware.ts` e `src/app/api/` nos caminhos exigidos pelo Next.js delegando para `@/server/*`
- [x] 7F.4 Atualizar aliases, worker (`opus-encoder.worker.ts`), mocks de testes (`vi.mock`), `README.md` e `AGENTS.md`
- [x] 7F.5 Validar após movimentação com `tsc --noEmit`, `npm test` (Vitest), `next build`, `graphify update .` (e `test:e2e` se Docker estiver disponível)

## 7G. Áudio Opus sempre estéreo (96 kbps)

- [x] 7G.1 Atualizar `docs/PRD.md`, `docs/hierarquia-coral-jardim-alvorada.md` e `docs/casos-de-uso-e2e-etapa-1.md` para **Opus 96 kbps estéreo** em todas as faixas (naipes, Todos e Playback; nunca mono)
- [x] 7G.2 Atualizar `audio-opus.client.ts`, `opus-wasm.encoder.ts` e `opus-encoder.worker.ts` para usar exclusivamente `96 kbps` e `channels: 2` (estéreo), removendo downmix/encoding mono
- [x] 7G.3 Atualizar traduções em `pt-BR.ts`, `en-US.ts` e `es-ES.ts` (`voiceTracks`, `audioQualityDesc`) removendo `64 kbps mono` e refletindo `96 kbps estéreo`
- [x] 7G.4 Atualizar testes Vitest (`opus-wasm.encoder.spec.ts`) e validar `tsc --noEmit`, Vitest, `test:e2e` e `graphify update .`

## 8. Pré-PR

- [x] 8.1 Atualizar `README.md`, `AGENTS.md`, `graphify update .` e `MemoryGraph` com o estado implementado
- [x] 8.2 Arquivar a change (`/openspec-archive-change`), conforme `openspec/config.yaml` (somente após autorização se envolver estado final)
- [x] 8.3 `git fetch`, `git merge origin/develop`, resolver conflitos e re-executar os testes

## Final. PR

- [x] Final.1 Commit final, push e PR no GitHub de `feature/fix-seguranca-e-upload-com-fallback` para `develop` (somente após autorização explícita). Sem deploy no Fly.
