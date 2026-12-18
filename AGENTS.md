# ⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO

**NUNCA dê `commit`, `push` ou `PR` sem autorização explícita do usuário.**
**NUNCA implemente código ser criar fluxo do spec.**
**NUNCA decida por conta própria, sempre pergunte se nbão houve decisão explicita da minha parte antes de implementar, mesmo que seja para corrigir um erro ou falha de entendimento meu.**
**Usar frases semelhantes a esta `Aprova tasks.md para iniciar a implementação?` viola minha autoridade se usar isto para bolar e já iniciar a implementação.**

## Delegation Rule (For Parent Agent)

Always pass the absolute path of the current repository in `workspace_path` when calling `delegate_local_executor or agent-minimal-executor`.

Sempre que for executar em um workspace filho, use um subagente para delegar a execução, passando o caminho absoluto do repositório atual em `workspace_path`. Isso garante que o subagente tenha contexto completo do ambiente e das dependências necessárias para a execução correta das tarefas
usando no gemini o comando `agent-minimal-executor`, já no claude use `delegate_local_executor` com sonnet 5.5 effort medium.

## Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA

> Documentação para humanos: [README.md](README.md) · PRD: [docs/PRD.md](docs/PRD.md) · Design System: [docs/design-system.md](docs/design-system.md) · Telas de referência: [docs/design/](docs/design/).
> Campos "A definir" devem ser preenchidos pelo dono do projeto. Não invente valores.

## Propósito

PWA que reúne, por música, partitura em PDF e áudios por naipe do coral da IPB do Jardim Alvorada, para estudar ouvindo e lendo na mesma tela (substitui WhatsApp e Google Drive).

## Decisão vigente (2026-12-17)

Esta seção prevalece sobre menções a Google Drive ou Dropbox neste arquivo. Change arquivada: `openspec/changes/archive/2026-12-18-fix-seguranca-e-upload-com-fallback/`.

- Banco: MongoDB. Arquivos (PDF e áudio): MongoDB GridFS.
- Google Drive e Dropbox: desativados por agora. Não integrar nem chamar.
- Comunicação externa sempre atrás de uma interface, com o BFF em arquitetura limpa. A classe concreta poderá ser trocada por qualquer bucket storage (ou `BLOB` no SQLite, `bytea` no PostgreSQL).
- Desenvolvimento local com o MongoDB do `docker-compose.yml`. O Fly.io está atrás e não tem MongoDB; deploy fora do escopo.

## Stack e Arquitetura de Pastas

- **PWA:** Next.js (React) + Tailwind CSS + Serwist (service worker) + PDF.js + Opus WASM (`crates/opus-wasm/` → `apps/web/public/wasm/opus_encoder.wasm`)
- **Backend / Dev 100% Offline:** BFF em Route Handlers do Next.js (`apps/web/src/app/api/`), MongoDB via Docker local, arquivos no GridFS, sessão `iron-session` com `role` e `mode` (`REGENTE_EMAIL` + `REGENTE_PIN` via `/entrar`)
- **Fronteiras (`apps/web/src/`):**
  - `src/app/`: apenas entrypoints exigidos pelo Next.js (`page.tsx`, `api/*`, `layout.tsx`, `sw.ts`, `fonts/`) + `src/middleware.ts`
  - `src/client/`: código exclusivo do navegador (`presentation/`, `application/`, `di/`, `infrastructure/`, `i18n/`, `components/`)
  - `src/server/`: código exclusivo do servidor (`auth/`, `domain/`, `application/`, `infrastructure/`, `presentation/`, `di/`)
  - `src/shared/`: compartilhado entre cliente e servidor (`domain/`, `types/`)
- **Testes E2E:** Playwright em paralelo (`apps/web/e2e/support/run-e2e.mjs` com `@testcontainers/mongodb` `mongo:7`, build `.next-e2e`, `E2E_WORKERS`, `E2E_BASE_PORT`, `E2E_SKIP_BUILD`, isolamento por `TEST_PARALLEL_INDEX`, cobertura mínima de 80% dos casos de uso)

## Comandos

| Ação | Comando |
| ---- | ------- |
| Build | `pnpm --filter web build` |
| Testes unitários | `pnpm --filter web test` |
| Testes E2E | `pnpm --filter web test:e2e` (runner paralelo `run-e2e.mjs` + Testcontainers `mongo:7`) |
| Banco local (Docker) | `docker compose up -d mongo` |
| Executar | `pnpm --filter web dev` |

## Regras de operação

1. **Regra Zero:** nunca presuma. Requisito ambíguo vira pergunta curta ao usuário.
2. **Autorização:** nunca `commit`, `push` ou criar PR sem "sim" explícito do usuário na conversa.
3. **Nunca sobrescreva** arquivo existente sem perguntar.
4. **Docker (Dev 100% Offline):** o MongoDB roda localmente em container Docker (sem dependência de cloud em dev).
5. **graphify:** com `graphify-out/graph.json` presente, consulte `graphify query "<pergunta>"` antes de varrer arquivos. Após alterar código, rode `graphify update .`.
6. **Qualidade & E2E:** toda feature da Etapa 1 deve possuir testes E2E cobrindo no mínimo **80% dos casos de uso**.

## Fluxo de especificação

OpenSpec (`openspec/`):

1. Proposta: `/openspec-propose` -> revisão e aprovação do usuário
2. Implementação: `/openspec-apply-change` task-by-task (com `## 0. Branch`, commits intermediários, testes E2E >= 80%, README, PR)
3. Encerramento: `/openspec-archive-change` -> merge -> cleanup

## Convenções

- Commits no formato Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- **Código 100% em inglês:** nomes de arquivos, classes, interfaces, métodos, DTOs, serviços, hooks e variáveis devem ser escritos em inglês (Clean Architecture + DIP em `src/client/`, `src/server/` e `src/shared/`).
- **Internacionalização (i18n) obrigatória:** toda interface deve suportar 3 idiomas (`pt-BR`, `en-US`, `es-ES`) via `apps/web/src/client/i18n/` (`useI18n`), com seletor compacto (`PT | EN | ES`) no menu do avatar, dentro do cabeçalho e zero strings hardcoded na UI.
- **Componentização Atômica React:** componentes de apresentação devem seguir Atomic Design (`atoms/`, `molecules/`, `organisms/`) em `apps/web/src/client/presentation/components/`, evitando telas monolíticas.
- Textos padrão da interface seguem o **Estilo B** em [docs/PRD.md](docs/PRD.md) (Inter + verde `#2F7D5B` / `#1F6B4A`, sem âmbar/laranja). Usar sempre "Treinar", nunca "Jogar".
- Confirmações devem usar o modal do sistema (`openConfirmDialog` / `ConfirmDialogHost`); nunca usar `window.confirm`, `window.alert` ou `window.prompt`.
- Toda música nasce sempre avulsa na Biblioteca (`presentationId: ""`), com vínculos N:N via `presentation.songs[]`; o naipe escolhido pelo coralista apenas destaca faixas sem bloquear outros naipes ou PDFs.

## Restrições

- Link da música é permanente (trocar PDF/áudio cria novo registro em `arquivos`, URL da música não muda).
- Código do coral armazenado apenas como hash; trocar código invalida sessões anônimas anteriores.
- Arquivos no GridFS, servidos só pelo BFF (`GET /api/files/:key`), com checagem de sessão no servidor.
- Áudio convertido no navegador via Rust/WASM (`crates/opus-wasm/` → `apps/web/public/wasm/opus_encoder.wasm`) para Opus estéreo com máximo `96 kbps` (abaixo de `96 kbps` mantém o kbps original; nunca usar áudio mono); PDF até 10 MB; barra de armazenamento de 300 MB.
- Lixeira com retenção de 30 dias (`deleteAt`). Músicas vencidas são apagadas quando o regente abre a Lixeira.
- Nunca commitar `.env`, `.env.local`, `REGENTE_PIN`, `SESSION_SECRET` ou outra credencial.
