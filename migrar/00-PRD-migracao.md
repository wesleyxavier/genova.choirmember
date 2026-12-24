# PRD de Migração — Opção B (Vercel sem Docker)

Este documento centraliza o plano de migração do repositório `genova.choirmember` para produção na Vercel **sem Docker**, mantendo Docker apenas para desenvolvimento local.

## 1. Visão Geral (Opção B)

O monorepo `genova.choirmember` permanece único. A produção na Vercel divide o sistema em dois projetos independentes:

| Projeto Vercel | `rootDirectory` | Runtime / Entrega | Função |
| --- | --- | --- | --- |
| `genova-choirmember-api` | `apps/api` | Rust nativo (`vercel_runtime` v2 + Axum) | Rotas `/api/*`, `/config.json`, sessão, MongoDB/GridFS |
| `genova-choirmember-web` | `apps/web` | Vite + React (CDN estática) | SPA, PWA offline, assets e proxy same-origin via rewrites |

- **Desenvolvimento local:** mantém container único em `http://localhost:3001` via `docker/compose.app.yml` + `mongo:7`.
- **Produção:** zero Docker. A API roda via runtime nativo `vercel_runtime` v2 e o frontend via CDN da Vercel.
- **Mesma origem (same-origin):** o `apps/web/vercel.json` encaminha `/api/*` e `/config.json` para a URL pública da API.

## 2. Papéis e Fluxo de Execução

| Papel | Modelo | Regra |
| --- | --- | --- |
| Executor | `Gemini Helium (Medium)` | Um subagente novo por tarefa, sem reutilizar contexto. |
| Revisor | `Gemini Helium (High)` | Um subagente novo após o término completo da implementação. |

### Regra Obrigatória de Testes

Execute testes automatizados **somente após finalizar toda a implementação**. Não rode baterias de teste entre passos intermediários.

### Regras de Higiene e Segurança

- Nunca leia, exiba ou commite arquivos `.env`, `.env.local` ou `.env.*`.
- Nunca execute `git commit`, `git push` ou abra PR sem autorização explícita.
- Não altere código de `apps/api` ou `apps/web` durante a fase de documentação.

## 3. Índice Passo a Passo

Leia o documento correspondente antes de iniciar cada etapa:

| Ordem | Etapa | Documento | Responsável |
| --- | --- | --- | --- |
| 1 | Arquitetura do backend Rust/Axum | [01-arquitetura-api.md](./01-arquitetura-api.md) | Referência |
| 2 | Arquitetura do frontend Vite/React/PWA | [02-arquitetura-web.md](./02-arquitetura-web.md) | Referência |
| 3 | Regras Vercel sem Docker e segurança | [03-regras-vercel-e-seguranca.md](./03-regras-vercel-e-seguranca.md) | Referência |
| 4 | Implementação das configurações e entrypoint | [04-implementacao.md](./04-implementacao.md) | `Gemini Helium (Medium)` |
| 5 | Deploy 1 — Ambiente Docker local | [05-deploy-docker-local.md](./05-deploy-docker-local.md) | `Gemini Helium (Medium)` |
| 6 | Deploy 2 — Produção na Vercel (sem Docker) | [06-deploy-producao-vercel.md](./06-deploy-producao-vercel.md) | `Gemini Helium (Medium)` |
| 7 | Validação final, testes e revisão | [07-validacao-e-revisao.md](./07-validacao-e-revisao.md) | `Gemini Helium (High)` |
