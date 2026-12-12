# Graph Report - coralista-acesso-estudo-perfil  (2026-12-12)

## Corpus Check
- 83 files · ~53,521 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 610 nodes · 1148 edges · 45 communities (40 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5dcba54c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- PRD — Kit de Ensaio do Coral
- design-system.md
- Kit de Ensaio do Coral — IPB
- Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA
- Telas
- Etapa 1 — Requisitos funcionais
- Métricas, riscos e questões em aberto
- AGENTS.md
- ADDED Requirements
- ADDED Requirements
- Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)
- compilerOptions
- getDb
- constructor
- clone
- scripts
- cachedResponseWillBeUsed
- layout.tsx
- _awaitComplete
- next.config.ts
- sw.ts
- PdfViewer.tsx
- next-env.d.ts
- postcss.config.mjs
- concept.md
- ADDED Requirements
- acesso-e-seguranca Specification
- repertorio-e-estudo Specification
- scripts
- ADDED Requirements
- ADDED Requirements
- Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)
- Design — Etapa 1: Hub de Repertório (`genova.choirmember`)
- scripts
- delete
- Workflow: Desenvolvimento Sequencial TDD + E2E por Caso de Uso
- Tasks: Coralista — Acesso, Estudo e Perfil
- Proposal: Coralista — Acesso, Estudo da Música e Perfil
- Design: Acesso, Estudo da Música e Perfil

## God Nodes (most connected - your core abstractions)
1. `Musica` - 33 edges
2. `IMusicaRepository` - 24 edges
3. `Apresentacao` - 21 edges
4. `ArquivoMusica` - 19 edges
5. `compilerOptions` - 16 edges
6. `IApresentacaoRepository` - 15 edges
7. `IArquivoStorage` - 14 edges
8. `PRD — Kit de Ensaio do Coral` - 14 edges
9. `constructor()` - 13 edges
10. `handle()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `TelaAcesso()` --indirect_call--> `c()`  [INFERRED]
  apps/web/src/presentation/components/acesso/TelaAcesso.tsx → apps/web/public/sw.js
- `TelaPerfil()` --indirect_call--> `c()`  [INFERRED]
  apps/web/src/presentation/components/perfil/TelaPerfil.tsx → apps/web/public/sw.js
- `CoralistaPrefs` --references--> `Naipe`  [EXTRACTED]
  apps/web/src/application/hooks/use-coralista-prefs.ts → apps/web/src/domain/constants/choir.constants.ts
- `DadosEstudoDto` --references--> `ArquivoMusica`  [EXTRACTED]
  apps/web/src/application/use-cases/estudo/carregar-musica-estudo.usecase.ts → apps/web/src/domain/entities/arquivo-musica.ts
- `SalvarApresentacaoDto` --references--> `StatusApresentacao`  [EXTRACTED]
  apps/web/src/domain/dtos/gerenciar.dto.ts → apps/web/src/domain/constants/choir.constants.ts

## Import Cycles
- None detected.

## Communities (45 total, 5 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.21
Nodes (10): idbDelete(), idbGet(), idbGetAll(), idbPut(), openChoirDb(), STORES, IndexedDbCoralRepository, IndexedDbMusicaRepository (+2 more)

### Community 1 - "design-system.md"
Cohesion: 0.06
Nodes (32): Comandos, Convenções, Delegation Rule (For Parent Agent), Fluxo de especificação, Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA, Propósito, ⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO, Regras de operação (+24 more)

### Community 2 - "Kit de Ensaio do Coral — IPB"
Cohesion: 0.17
Nodes (11): ArquivoMusica, Coral, LoopAB, Musica, Naipe, NAIPES, PapelMembro, Pasta (+3 more)

### Community 3 - "Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA"
Cohesion: 0.08
Nodes (9): createHandlerBoundToUrl(), getEndEntryFromIndex(), getFirstEntryByQueueName(), getLastEntryByQueueName(), getPrecacheKeyForUrl(), matchPrecache(), popRequest(), _removeRequest() (+1 more)

### Community 4 - "Telas"
Cohesion: 0.08
Nodes (35): CoralistaPrefs, isNaipeValido(), useCoralistaPrefs(), useUserRole(), container, Naipe, NAIPES, ROTULOS_AUDIO (+27 more)

### Community 5 - "Etapa 1 — Requisitos funcionais"
Cohesion: 0.19
Nodes (22): c(), cacheMatch(), cachePut(), _ensureResponseSafeToCache(), fetch(), fetchAndCachePut(), findMatchingRoute(), getCacheKey() (+14 more)

### Community 6 - "Métricas, riscos e questões em aberto"
Cohesion: 0.06
Nodes (31): dependencies, lucide-react, next, pdfjs-dist, react, react-dom, serwist, @serwist/next (+23 more)

### Community 7 - "AGENTS.md"
Cohesion: 0.06
Nodes (31): Acesso, App montador de treino (desktop), Arquitetura e stack, Escopo por etapas, Estudo da música, Etapa 1 — Requisitos funcionais, Etapa 2 — Requisitos funcionais, Etapa 3 — Requisitos funcionais (login por convite) (+23 more)

### Community 8 - "ADDED Requirements"
Cohesion: 0.06
Nodes (29): CarregarMusicaEstudoUseCase, DadosEstudoDto, InMemoryApresentacaoRepo, InMemoryMusicaRepo, ExcluirMusicaPermanenteUseCase, InMemoryMusicaRepo, SalvarApresentacaoUseCase, SalvarMusicaUseCase (+21 more)

### Community 9 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 10 - "Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)"
Cohesion: 0.18
Nodes (13): addEntry(), b(), get(), getAllEntriesByQueueName(), getDb(), getEntryCountByQueueName(), getFirstEntryId(), _getId() (+5 more)

### Community 11 - "compilerOptions"
Cohesion: 0.12
Nodes (16): 1. Início (`/`), 2. Repertório (`/repertorio`), 3. Gerenciar Repertório (`/gerenciar`), Arquitetura de Pastas da Apresentação e Camadas (Clean Architecture + DIP), Componentes & Ações, Componentes & Ações, Componentes & Ações, Estados da Tela (+8 more)

### Community 12 - "getDb"
Cohesion: 0.12
Nodes (15): Cenários de Teste — Frontend E2E, Cenários de Teste — Frontend E2E, Cenários de Teste — Frontend E2E, Cenários de Teste — Frontend Unit, Cenários de Teste — Frontend Unit, Cenários de Teste — Frontend Unit, Fluxo Principal, Fluxo Principal (+7 more)

### Community 13 - "constructor"
Cohesion: 0.25
Nodes (9): _addSyncListener(), addToPrecacheList(), constructor(), getIntegrityForPrecacheKey(), getUrlsToPrecacheKeys(), _match(), registerCapture(), registerRoute() (+1 more)

### Community 14 - "clone"
Cohesion: 0.38
Nodes (7): _addRequest(), clone(), fromRequest(), pushRequest(), replayRequests(), toObject(), unshiftRequest()

### Community 15 - "scripts"
Cohesion: 0.17
Nodes (11): 0. Branch, 1.1 Commit Group 1, 1. Limpeza Legacy & Camada `domain/` + Interfaces DIP, 2.1 Commit Group 2, 2. Camadas `application/`, `infrastructure/` (`IndexedDB`) e `di/`, 3.1 Commit Group 3, 3. Telas `presentation/` + `app/` Fiéis aos Prints ("Alvorada Arcade"), 4.1 Commit Group 4 (+3 more)

### Community 16 - "cachedResponseWillBeUsed"
Cohesion: 0.38
Nodes (7): cacheDidUpdate(), cachedResponseWillBeUsed(), expireEntries(), _getCacheExpiration(), _getDateHeaderTimestamp(), _isResponseDateFresh(), updateTimestamp()

### Community 17 - "layout.tsx"
Cohesion: 0.29
Nodes (5): lora, metadata, nunito, redditMono, viewport

### Community 18 - "_awaitComplete"
Cohesion: 0.40
Nodes (6): _awaitComplete(), destroy(), doneWaiting(), _getResponse(), handleAll(), runCallbacks()

### Community 22 - "PdfViewer.tsx"
Cohesion: 0.20
Nodes (9): painel-do-regente Specification, Purpose, Requirement: Cadastro, Upload de PDF/Áudios no IndexedDB e Preview Inline, Requirement: Exclusão Permanente de Música (Sem Lixeira), Requirement: Layout Mestre-Detalhe de Gerenciar Repertório, Requirements, Scenario: Criar ou editar apresentação (`atual` / `passado` + link Drive), Scenario: Regente exclui música permanentemente (+1 more)

### Community 29 - "concept.md"
Cohesion: 0.22
Nodes (8): Arquitetura Macro, Fora de Escopo, Funcionalidades por Área, Jornadas de Usuário, Mapa Funcional, Riscos Iniciais, Viabilidade, Visão

### Community 30 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Cadastro, Upload de PDF/Áudios no IndexedDB e Preview Inline, Requirement: Exclusão Permanente de Música (Sem Lixeira), Requirement: Layout Mestre-Detalhe de Gerenciar Repertório, Scenario: Criar ou editar apresentação (`atual` / `passado` + link Drive), Scenario: Regente exclui música permanentemente, Scenario: Regente sobe PDF e áudios no IndexedDB, Spec — Painel do Regente / Gerenciar Repertório (Etapa 1 — Fase Atual)

### Community 31 - "acesso-e-seguranca Specification"
Cohesion: 0.22
Nodes (8): acesso-e-seguranca Specification, Purpose, Requirement: Entrada Direta no App e Alternância de Papel por Variável de Ambiente, Requirement: Menus Futuros Visíveis e Desabilitados, Requirements, Scenario: Acesso em modo coralista via variável de ambiente, Scenario: Acesso em modo regente (padrão), Scenario: Tentativa de clicar em tela futura desabilitada

### Community 32 - "repertorio-e-estudo Specification"
Cohesion: 0.22
Nodes (8): Purpose, repertorio-e-estudo Specification, Requirement: Repertório por Apresentações (`atual` vs `passado`), Link Drive e Busca sem Acento, Requirement: Tela Inicial (`Início`) Fiel ao Design em Modo Regente e Coralista, Requirements, Scenario: Apresentação passada exibe link do Google Drive, Scenario: Busca sem acento entre apresentações, Scenario: Clique em item de "Precisa de atenção" no Início do Regente

### Community 33 - "scripts"
Cohesion: 0.17
Nodes (12): UploadArquivoInput, RotuloAudio, TipoArquivo, ArquivoMusica, ArquivoLimiteError, DomainError, ValidacaoError, calcularSituacaoMusica() (+4 more)

### Community 34 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Entrada Direta no App e Alternância de Papel por Variável de Ambiente, Requirement: Menus Futuros Visíveis e Desabilitados, Scenario: Acesso em modo coralista via variável de ambiente, Scenario: Acesso em modo regente (padrão), Scenario: Tentativa de clicar em tela futura desabilitada, Spec — Acesso e Segurança (Etapa 1 — Fase Atual Sem Login)

### Community 35 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Repertório por Apresentações (`atual` vs `passado`), Link Drive e Busca sem Acento, Requirement: Tela Inicial (`Início`) Fiel ao Design em Modo Regente e Coralista, Scenario: Apresentação passada exibe link do Google Drive, Scenario: Busca sem acento entre apresentações, Scenario: Clique em item de "Precisa de atenção" no Início do Regente, Spec — Início e Repertório por Apresentações (Etapa 1 — Fase Atual)

### Community 36 - "Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)"
Cohesion: 0.33
Nodes (5): Impact, Out of Scope, Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`), What Changes, Why

### Community 37 - "Design — Etapa 1: Hub de Repertório (`genova.choirmember`)"
Cohesion: 0.50
Nodes (3): Arquitetura Geral (Clean Architecture + Inversão de Dependência), Design — Etapa 1: Hub de Repertório (`genova.choirmember`), Estratégia de Testes (Obrigatória por `openspec/config.yaml`)

### Community 38 - "scripts"
Cohesion: 0.20
Nodes (9): dependencies, pnpm, name, private, scripts, build, dev, test (+1 more)

### Community 39 - "delete"
Cohesion: 0.22
Nodes (9): delete(), deleteCacheAndMetadata(), deleteEntry(), h(), handleActivate(), l(), popEntry(), _removeEntry() (+1 more)

### Community 40 - "Workflow: Desenvolvimento Sequencial TDD + E2E por Caso de Uso"
Cohesion: 0.50
Nodes (3): Papéis e Delegação, Sequência Obrigatória por Tarefa / Caso de Uso, Workflow: Desenvolvimento Sequencial TDD + E2E por Caso de Uso

### Community 41 - "Tasks: Coralista — Acesso, Estudo e Perfil"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Domínio & TDD Unitário, 2. Telas & Navegação, 3. Verificação Unitária & E2E, Tasks: Coralista — Acesso, Estudo e Perfil

### Community 42 - "Proposal: Coralista — Acesso, Estudo da Música e Perfil"
Cohesion: 0.50
Nodes (3): Contexto, Escopo, Proposal: Coralista — Acesso, Estudo da Música e Perfil

## Knowledge Gaps
- **209 isolated node(s):** `withSerwist`, `nextConfig`, `name`, `version`, `private` (+204 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `c()` connect `Etapa 1 — Requisitos funcionais` to `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA`, `Telas`?**
  _High betweenness centrality (0.110) - this node is a cross-community bridge._
- **Why does `TelaPerfil()` connect `Telas` to `Etapa 1 — Requisitos funcionais`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Why does `TelaAcesso()` connect `Telas` to `Etapa 1 — Requisitos funcionais`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **What connects `NOTE: This file should not be edited`, `withSerwist`, `nextConfig` to the rest of the system?**
  _210 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `design-system.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` be split into smaller, more focused modules?**
  _Cohesion score 0.08045977011494253 - nodes in this community are weakly interconnected._
- **Should `Telas` be split into smaller, more focused modules?**
  _Cohesion score 0.08469945355191257 - nodes in this community are weakly interconnected._