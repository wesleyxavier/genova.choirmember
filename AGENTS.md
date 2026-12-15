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

## Stack

- **PWA:** Next.js (React) + Tailwind CSS + Serwist (service worker) + PDF.js
- **Backend / Dev 100% Offline:** Supabase (Auth anônimo e Google, PostgreSQL + RLS, Storage, Edge Functions, `pg_cron`) via Docker local
- **Testes E2E:** Playwright (cobertura mínima de 80% dos casos de uso)

## Comandos

| Ação | Comando |
| ---- | ------- |
| Build | `pnpm --filter web build` |
| Testes unitários | `pnpm --filter web test` |
| Testes E2E | `pnpm --filter web test:e2e` |
| Banco local (Docker) | `supabase start` |
| Executar | `pnpm --filter web dev` |

## Regras de operação

1. **Regra Zero:** nunca presuma. Requisito ambíguo vira pergunta curta ao usuário.
2. **Autorização:** nunca `commit`, `push` ou criar PR sem "sim" explícito do usuário na conversa.
3. **Nunca sobrescreva** arquivo existente sem perguntar.
4. **Docker (Dev 100% Offline):** banco de dados e infraestrutura Supabase rodam localmente em containers Docker (sem dependência de cloud em dev).
5. **graphify:** com `graphify-out/graph.json` presente, consulte `graphify query "<pergunta>"` antes de varrer arquivos. Após alterar código, rode `graphify update .`.
6. **Qualidade & E2E:** toda feature da Etapa 1 deve possuir testes E2E cobrindo no mínimo **80% dos casos de uso**.

## Fluxo de especificação

OpenSpec (`openspec/`):

1. Proposta: `/openspec-propose` -> revisão e aprovação do usuário
2. Implementação: `/openspec-apply-change` task-by-task (com `## 0. Branch`, commits intermediários, testes E2E >= 80%, README, PR)
3. Encerramento: `/openspec-archive-change` -> merge -> cleanup

## Convenções

- Commits no formato Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- **Código 100% em inglês:** nomes de arquivos, classes, interfaces, métodos, DTOs, serviços, hooks e variáveis devem ser escritos em inglês (Clean Architecture + DIP em `domain/`, `application/`, `infrastructure/`, `di/`).
- **Internacionalização (i18n) obrigatória:** toda interface deve suportar 3 idiomas (`pt-BR`, `en-US`, `es-ES`) via `apps/web/src/i18n/` (`useI18n`), com seletor compacto (`PT | EN | ES`) no cabeçalho e zero strings hardcoded na UI.
- **Componentização Atômica React:** componentes de apresentação devem seguir Atomic Design (`atoms/`, `molecules/`, `organisms/`) em `apps/web/src/presentation/components/`, evitando telas monolíticas.
- Textos padrão da interface em português do Brasil seguem o design system "Alvorada Arcade (tons suaves)" ([docs/design-system.md](docs/design-system.md)). Usar sempre "Treinar", nunca "Jogar".
- Toda tabela nova no Supabase nasce com RLS ligado e políticas na mesma migration.

## Restrições

- Link da música é permanente (trocar PDF/áudio cria novo registro em `arquivos`, URL da música não muda).
- Código do coral armazenado apenas como hash; trocar código invalida sessões anônimas anteriores.
- Buckets do Storage privados com links assinados.
- Áudio convertido para AAC mono 64 kbps antes do envio; PDF até 10 MB; limite inicial de 300 MB por coral.
- Lixeira com retenção de 30 dias via `pg_cron`.
- Nunca commitar `.env`, `.env.local` ou `service_role` key.
