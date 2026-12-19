# Design — Etapa 1: Hub de Repertório (`genova.choirmember`)

## Arquitetura Geral (Clean Architecture + Inversão de Dependência)
Baseada na organização de `genovalv.app.admin` (`domain/`, `application/`, `infrastructure/`, `di/`, `presentation/`, `app/`), garantindo troca futura de persistência e autenticação **sem modificar regras de negócio nem componentes de UI**:

- **`domain/` (Puro, sem dependências externas):**
  - `entities/`: `Coral`, `Apresentacao` (`status: 'atual' | 'passado'`, `driveUrl`), `Musica` (sem `removida_em`), `ArquivoMusica` (`tipo: 'pdf' | 'audio'`, `rotulo: 'PDF' | 'Completa' | 'Sem vocais' | 'Soprano' | 'Contralto' | 'Tenor' | 'Baixo'`).
  - `interfaces/`:
    - `ICoralRepository`: leitura/atualização de metadados e recado do regente.
    - `IApresentacaoRepository`: listar, criar, editar, reordenar apresentações (`atual` / `passado`).
    - `IMusicaRepository`: listar, buscar, salvar, marcar visualizada, excluir permanentemente (`delete`).
    - `IArquivoStorage`: `save(key, blob)`, `read(key)`, `delete(key)`.
  - `services/`: `normalizarTextoBusca`, `calcularSituacaoMusica`, `listarPendenciasAtencao` (`Precisa de atenção`), `classificarMarcadorMusica` (`Novo` / `Atualizado`), `validarArquivoUpload` (PDF <= 10 MB).

- **`application/` (Orquestração via Inversão de Dependência — DIP):**
  - `use-cases/` recebem `ICoralRepository`, `IApresentacaoRepository`, `IMusicaRepository` e `IArquivoStorage` por **injeção de dependência** (zero `import` de `infrastructure/`).
  - Use cases principais:
    - `home/carregar-inicio.usecase.ts`
    - `repertorio/listar-repertorio.usecase.ts`
    - `gerenciar/salvar-apresentacao.usecase.ts`
    - `gerenciar/salvar-musica.usecase.ts`
    - `gerenciar/upload-arquivo.usecase.ts`
    - `gerenciar/excluir-musica-permanente.usecase.ts`

- **`infrastructure/` (Implementações Plugáveis):**
  - **Fase Atual (100% Browser / Netlify):**
    - `db/indexeddb-client.ts` + `indexeddb-seed.ts`
    - `db/indexeddb-coral.repository.ts`, `indexeddb-apresentacao.repository.ts`, `indexeddb-musica.repository.ts`
    - `storage/indexeddb-arquivo-storage.ts` (armazena `Blob` de PDFs e áudios sem limite ~5 MB do `localStorage`) e `memory-arquivo-storage.ts` (para testes unitários)
    - `config/env.ts`: lê `NEXT_PUBLIC_USER_ROLE` (`regente` | `coralista`, padrão `regente`) e mantém preparado `REGENTE_EMAILS` (`wesleyxavier@gmail.com` no `.env.example` para Próxima Fase).
  - **Próxima Fase (Troca apenas em `infrastructure/` e `di/container.ts`):**
    - `HttpApi*Repository` -> Next.js Route Handlers + Kysely + `pg` (PostgreSQL `choirmember` + Testcontainers).
    - `SupabaseAuthProvider` (somente Google + `REGENTE_EMAILS=wesleyxavier@gmail.com` + `membros`).
    - `TelegramArquivoStorage` (`< 20 MB` + Webhook) e `BackblazeB2ArquivoStorage` (`>= 20 MB`).

- **`di/container.ts`:**
  - Compõe e exporta factory/singleton de use-cases injetando os repositórios e storage ativos (permitindo sobrescrita fácil em testes unitários e na transição para PostgreSQL).

- **`presentation/` + `app/`:**
  - Next.js App Router (`/` -> `Início`, `/repertorio` -> `Repertório`, `/gerenciar` -> `Gerenciar Repertório`), estilizado com Tailwind CSS + tokens de [design-system.md](../../../docs/design-system.md) ("Alvorada Arcade (tons suaves)").
  - Menus (`TopNav` desktop e `BottomNav` mobile) fiéis aos 6 prints de referência, mantendo itens de fases futuras (`Treinar`, `Desafios`, `Estatísticas`, `Conquistas`, `Convidar membros`, `Perfil`, `Estudar`) visíveis e desabilitados.

## Estratégia de Testes (Obrigatória por `openspec/config.yaml`)
1. **Testes Unitários (Vitest):**
   - `domain/services/*.spec.ts`: normalização de busca, diagnóstico `Precisa de atenção`, situação da música, marcadores `Novo`/`Atualizado`, validação de arquivo.
   - `application/use-cases/**/*.spec.ts`: testa todos os use-cases injetando repositórios em memória e `MemoryArquivoStorage` (validando DIP).
   - `presentation/components/**/*.spec.ts`: testa renderização condicional por `NEXT_PUBLIC_USER_ROLE` (`regente` vs `coralista`) e estado `disabled` dos menus futuros.
2. **Testes E2E + Fidelidade Visual (Playwright):**
   - Sobe `apps/web` real em desktop (`1280x800`) e mobile (`390x844`) nos modos `regente` e `coralista`.
   - Valida fluxos reais (UC-01, UC-02, UC-03): navegação, `Precisa de atenção`, busca sem acento, apresentações `atual` vs `passado` + link Drive, cadastro/upload no `IndexedDB`, edição e exclusão permanente sem Lixeira.
   - Captura screenshots de todas as telas ativas (`inicio-regente`, `inicio-coralista`, `repertorio`, `gerenciar`) em desktop e mobile para comparação visual fiel contra os 6 prints de referência.
