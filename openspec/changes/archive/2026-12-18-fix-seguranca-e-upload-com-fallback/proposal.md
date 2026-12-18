## Why

O app informa sucesso em uploads e importações que não gravaram arquivo nenhum, e importar numa música existente substitui os arquivos dela (achados C1 e C2 de `docs/auditoria-etapa-1-prd-v4.md`). O dono do projeto decidiu desativar Google Drive e Dropbox por enquanto, guardar tudo no MongoDB (GridFS) atrás de uma interface, alinhar toda a Etapa 1 com o **PRD v7** (`docs/PRD.md`, `docs/hierarquia-coral-jardim-alvorada.md`, `docs/casos-de-uso-e2e-etapa-1.md`), concluir o **Dashboard 7C** fiel à proposta visual (`docs/design/Coral Jardim Alvorada — nova proposta visual - Etapa 1.html`) e rodar a suíte E2E em paralelo com **Testcontainers** (`7D`).

## What Changes

- Grava PDF e áudio no MongoDB via GridFS, atrás da interface `IFileStore`.
- Move upload, download, importação e exclusão definitiva para use cases em arquitetura limpa. As rotas só validam e delegam.
- **BREAKING**: desativa Google Drive e Dropbox. Somem da UI e as rotas `/api/drive/*`, `/api/import/google-drive` e `/api/storage/*` respondem 404. O código dos gateways permanece no repositório.
- O upload que falha mostra erro e não altera a música.
- O Importar aceita só pasta local, envia os arquivos de verdade, soma à música existente e substitui apenas o mesmo naipe.
- A exclusão definitiva apaga os arquivos no GridFS antes de remover a música. Se falhar, a música fica na Lixeira.
- **Login obrigatório e modos na sessão (PRD v7):** tela cheia `/entrar` com `REGENTE_EMAIL` + `REGENTE_PIN` (`POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/mode`, `POST /api/auth/logout`). Toda página e rota da API exige sessão (`401` sem ela, incluindo leitura e `/api/files/:key`). O perfil de regente pode alternar para modo coralista e voltar; no modo coralista (e para futuros usuários coralistas) rotas de escrita respondem `403`. Rate limit usa `Fly-Client-IP` com fallback para chave fixa do servidor quando não houver header do Fly (nunca `X-Forwarded-For` nem `X-Real-IP`).
- **Apresentações e músicas soltas (PRD v7):** apresentações possuem `dates` (uma ou mais datas YYYY-MM-DD sem hora), período ativo opcional (`activeFrom` / `activeUntil`, horário de Brasília, sem cron) e nascimento com `published: false` (`preparacao` invisível ao coralista). Suporte a músicas liberadas soltas (`status: "disponivel" | "ativa"`, `activeFrom`/`activeUntil`) e seção `R3b` em `/apresentacoes`.
- **Dashboard 7C e Identidade Visual Estilo B (PRD v7 seção 5):** Início dinâmico do regente e do coralista fiel ao HTML de referência, corrigindo contraste verde/branco no card do coralista (sem botão destacado `Ver as músicas`), barra de 300 MB em `Armazenamento`, badges `Em preparação` em cinza/verde (sem âmbar/dourado/laranja), remoção de texto residual de provedor em Configurações, nomes completos de idioma (`Português (Brasil)`, `English`, `Español`), `C1` (`/bem-vindo`) pós-login só escolha de naipe, `C6` menu do avatar no modo coralista, e licença `OFL-FredokaOne.txt` em `apps/web/src/app/fonts/`.
- **7A mantido:** player de áudio por naipe, abrir/baixar PDF, `Range` 206 no GridFS e cache offline via Serwist continuam ativos (exigindo sessão autenticada).
- **7D:** suíte E2E em paralelo com `@testcontainers/mongodb` e workers isolados por `TEST_PARALLEL_INDEX`, documentada em `README.md` e `AGENTS.md`.
- **7F (Reorganização estrutural):** mover código compartilhado (`domain/`, `types/`) para `apps/web/src/shared/`, código exclusivo do frontend (`presentation/`, `application/`, `di/`, `infrastructure/`, `i18n/`, `components/IconsSvg.tsx`) para `apps/web/src/client/` e autenticação de servidor (`lib/auth/`) para `apps/web/src/server/auth/`, mantendo apenas os entrypoints exigidos pelo Next.js em `src/app/` (páginas + `api/`) e `src/middleware.ts`.
- **7G (Áudio Opus sempre estéreo 96 kbps):** remover encoding mono; converter todas as faixas (naipes, Todos e Playback) em Opus **96 kbps estéreo** (`channels: 2`), atualizando `docs/PRD.md`, documentos auxiliares, strings i18n, encoder WASM e testes.

Fora desta change: Fly.io em produção, autenticação definitiva de contas de coralistas (Etapa 4), Treino de afinação (Etapa 3) e Modo desafio (Etapa 5).

## Capabilities

### New Capabilities
- `file-storage`: interface de storage, implementação GridFS, upload, download e exclusão de arquivos, importação de pasta local e desativação dos provedores externos.
- `prd-v7-etapa1`: alinhamento completo ao PRD v7 (login `/entrar`, modos na sessão com `403`, apresentações com múltiplas datas e período ativo, músicas soltas `R3b`, `C1`/`C6`, Dashboard 7C e identidade visual Estilo B, E2E paralelo com Testcontainers).

### Modified Capabilities
- `acesso-e-seguranca`: login obrigatório com `REGENTE_EMAIL` + `REGENTE_PIN`, `401` em leitura sem sessão, `403` escrita no modo coralista, bloqueio por `Fly-Client-IP` com fallback fixo e visibilidade de apresentação em preparação.
- `chorister-playback`: acesso autenticado (qualquer sessão válida) para arquivos ativos/disponíveis, mantendo streaming com `Range` 206 e cache offline.
- `painel-do-regente`: arquivos deixam o IndexedDB e vão para o GridFS; exclusão definitiva passa pela Lixeira.
- `alvorada-arcade-design`: removido e substituído pelo Estilo B (`prd-v7-etapa1`).
- `storage-google-drive`: requisitos do provedor suspensos.
- `storage-dropbox`: requisitos do provedor suspensos.
- `manage-navigation-and-settings`: sai o seletor global de provedor.
- `manage-upload-ux`: sai o explorador de pastas na nuvem.
- `repertoire-actions`: sai a sincronização com a nuvem e botão `+ Mais músicas`.
- `e2e-test-data`: a suíte usa o storage real (GridFS) e Testcontainers em paralelo.

## Impact

- `apps/web/src/shared/**`: camada compartilhada (`domain/`, `types/`).
- `apps/web/src/client/**`: código exclusivo do PWA cliente (`presentation/`, `application/`, `di/`, `infrastructure/`, `i18n/`, `components/IconsSvg.tsx`).
- `apps/web/src/server/**`: interface `IFileStore`, use cases, `GridFsFileStore`, DI, regras de período ativo (`activeFrom`/`activeUntil`), múltiplas datas e autenticação (`auth/` vindo de `lib/auth/`).
- `apps/web/src/app/**` e `apps/web/src/middleware.ts`: entrypoints e assets exigidos pelo Next.js (páginas, `api/*`, `layout.tsx`, `sw.ts`, `fonts/`).
- `docs/` e `apps/web/src/app/fonts/`: `PRD.md` (v7), `hierarquia-coral-jardim-alvorada.md`, `casos-de-uso-e2e-etapa-1.md`, `fontes-coral.md`, `OFL-FredokaOne.txt`.
- Testes Vitest e Playwright com Testcontainers (`mongo:7`).
