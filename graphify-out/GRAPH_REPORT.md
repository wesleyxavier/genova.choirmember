# Graph Report - genova.choirmember  (2026-12-12)

## Corpus Check
- 112 files · ~69,235 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 777 nodes · 1587 edges · 57 communities (49 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `92cb78ad`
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
- Tasks: Regente — Completar Gerenciar e Membros
- Proposal: Regente — Completar Gerenciar e Tela de Membros
- Design: Regente — Gerenciar Completo e Membros
- TelaTreinar.tsx
- Naipe
- cachedResponseWillBeUsed
- Tasks: Montador de Treino, Treino de Afinação e Desafios
- Proposal: Montador de Treino, Tela de Treino de Afinação e Modo Desafio
- Design: Montador de Treino, Treino de Afinação e Desafios
- Release v0.2.0 — Telas Completas (Coralista, Regente, Montador e Desafios)

## God Nodes (most connected - your core abstractions)
1. `Musica` - 42 edges
2. `IMusicaRepository` - 27 edges
3. `Apresentacao` - 21 edges
4. `idbPut()` - 21 edges
5. `ensureIndexedDbSeeded()` - 20 edges
6. `ArquivoMusica` - 19 edges
7. `useUserRole()` - 18 edges
8. `Naipe` - 16 edges
9. `Coral` - 16 edges
10. `compilerOptions` - 16 edges

## Surprising Connections (you probably didn't know these)
- `TelaAcesso()` --indirect_call--> `c()`  [INFERRED]
  apps/web/src/presentation/components/acesso/TelaAcesso.tsx → apps/web/public/sw.js
- `TelaPerfil()` --indirect_call--> `c()`  [INFERRED]
  apps/web/src/presentation/components/perfil/TelaPerfil.tsx → apps/web/public/sw.js
- `CoralistaPrefs` --references--> `Naipe`  [EXTRACTED]
  apps/web/src/application/hooks/use-coralista-prefs.ts → apps/web/src/domain/constants/choir.constants.ts
- `TelaAcesso()` --calls--> `useCoralistaPrefs()`  [EXTRACTED]
  apps/web/src/presentation/components/acesso/TelaAcesso.tsx → apps/web/src/application/hooks/use-coralista-prefs.ts
- `TelaEstudo()` --calls--> `useCoralistaPrefs()`  [EXTRACTED]
  apps/web/src/presentation/components/estudo/TelaEstudo.tsx → apps/web/src/application/hooks/use-coralista-prefs.ts

## Import Cycles
- None detected.

## Communities (57 total, 8 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.08
Nodes (30): InMemoryApresentacaoRepo, SalvarApresentacaoUseCase, CarregarInicioUseCase, DadosInicioDto, DadosRepertorioDto, ListarRepertorioUseCase, apresentacaoRepo, arquivoStorage (+22 more)

### Community 1 - "design-system.md"
Cohesion: 0.09
Nodes (21): Comandos, Convenções, Delegation Rule (For Parent Agent), Fluxo de especificação, Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA, Propósito, ⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO, Regras de operação (+13 more)

### Community 2 - "Kit de Ensaio do Coral — IPB"
Cohesion: 0.17
Nodes (11): ArquivoMusica, Coral, LoopAB, Musica, Naipe, NAIPES, PapelMembro, Pasta (+3 more)

### Community 3 - "Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA"
Cohesion: 0.07
Nodes (13): createHandlerBoundToUrl(), deleteEntry(), getEndEntryFromIndex(), getFirstEntryByQueueName(), getLastEntryByQueueName(), getPrecacheKeyForUrl(), matchPrecache(), popEntry() (+5 more)

### Community 4 - "Telas"
Cohesion: 0.09
Nodes (33): isNaipeValido(), useCoralistaPrefs(), useUserRole(), container, NAIPES, ROTULOS_AUDIO, StatusApresentacao, UserRole (+25 more)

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
Cohesion: 0.07
Nodes (16): CarregarMusicaEstudoUseCase, DadosEstudoDto, InMemoryMusicaRepo, ExcluirMusicaPermanenteUseCase, InMemoryMusicaRepo, SalvarMusicaUseCase, UploadArquivoInput, UploadArquivoUseCase (+8 more)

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
Cohesion: 0.20
Nodes (12): addToPrecacheList(), constructor(), delete(), deleteCacheAndMetadata(), getIntegrityForPrecacheKey(), getUrlsToPrecacheKeys(), h(), handleActivate() (+4 more)

### Community 14 - "clone"
Cohesion: 0.28
Nodes (9): _addRequest(), _addSyncListener(), clone(), fromRequest(), pushRequest(), registerSync(), replayRequests(), toObject() (+1 more)

### Community 15 - "scripts"
Cohesion: 0.17
Nodes (11): 0. Branch, 1.1 Commit Group 1, 1. Limpeza Legacy & Camada `domain/` + Interfaces DIP, 2.1 Commit Group 2, 2. Camadas `application/`, `infrastructure/` (`IndexedDB`) e `di/`, 3.1 Commit Group 3, 3. Telas `presentation/` + `app/` Fiéis aos Prints ("Alvorada Arcade"), 4.1 Commit Group 4 (+3 more)

### Community 16 - "cachedResponseWillBeUsed"
Cohesion: 0.17
Nodes (11): Changelog, Colors, Components, Elevation & Depth, Layout & Spacing, Motion & Micro-interaction, Overview, Regras de uso das cores (+3 more)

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
Cohesion: 0.15
Nodes (12): Agrupamento A — Visão Coralista & Acesso (Etapas 1 e 3), Agrupamento B — Visão Regente (Etapas 1 e 3), Agrupamento C — Visão Preparador & Treino / Desafios (Etapas 2 e 4), Catálogo de Casos de Uso — Novas Telas e Funcionalidades, UC-04: Tela 0 — Primeiro Acesso (`/acesso`), UC-05: Tela 2 — Estudo da Música (`/estudo/[id]`), UC-06: Perfil / Meu Naipe (`/perfil`), UC-07: Completar `/gerenciar` — Lixeira (30 dias), Código do Coral e Cota de Espaço (+4 more)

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
Cohesion: 0.18
Nodes (14): calcularProximoEstadoAB(), EstadoAB, EstadoTentativasCodigo, formatarTempoMMSS(), normalizarCodigoCoral(), obterSegundosRestantesBloqueio(), registrarTentativaCodigo(), validarCodigoCoral() (+6 more)

### Community 40 - "Workflow: Desenvolvimento Sequencial TDD + E2E por Caso de Uso"
Cohesion: 0.50
Nodes (3): Papéis e Delegação, Sequência Obrigatória por Tarefa / Caso de Uso, Workflow: Desenvolvimento Sequencial TDD + E2E por Caso de Uso

### Community 41 - "Tasks: Coralista — Acesso, Estudo e Perfil"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Domínio & TDD Unitário, 2. Telas & Navegação, 3. Verificação Unitária & E2E, Tasks: Coralista — Acesso, Estudo e Perfil

### Community 42 - "Proposal: Coralista — Acesso, Estudo da Música e Perfil"
Cohesion: 0.50
Nodes (3): Contexto, Escopo, Proposal: Coralista — Acesso, Estudo da Música e Perfil

### Community 45 - "Tasks: Regente — Completar Gerenciar e Membros"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Domínio & TDD Unitário, 2. Telas & Navegação, 3. Verificação Unitária & E2E, Tasks: Regente — Completar Gerenciar e Membros

### Community 46 - "Proposal: Regente — Completar Gerenciar e Tela de Membros"
Cohesion: 0.50
Nodes (3): Contexto, Escopo, Proposal: Regente — Completar Gerenciar e Tela de Membros

### Community 49 - "TelaTreinar.tsx"
Cohesion: 0.07
Nodes (41): ConquistaDefinicao, NotaTreino, OrigemNotaTreino, PacoteTreino, ProgressoDesafio, TipoFone, avaliarConquistasDesbloqueadas(), calcularDesvioCents() (+33 more)

### Community 50 - "Naipe"
Cohesion: 0.14
Nodes (16): CoralistaPrefs, Naipe, MembroCoral, PapelMembro, StatusMembro, ConvidarMembroDto, IMembroRepository, calcularDiasRestantesLixeira() (+8 more)

### Community 51 - "cachedResponseWillBeUsed"
Cohesion: 0.38
Nodes (7): cacheDidUpdate(), cachedResponseWillBeUsed(), expireEntries(), _getCacheExpiration(), _getDateHeaderTimestamp(), _isResponseDateFresh(), updateTimestamp()

### Community 52 - "Tasks: Montador de Treino, Treino de Afinação e Desafios"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Domínio & TDD Unitário, 2. Telas & Navegação, 3. Verificação Unitária & E2E, Tasks: Montador de Treino, Treino de Afinação e Desafios

### Community 53 - "Proposal: Montador de Treino, Tela de Treino de Afinação e Modo Desafio"
Cohesion: 0.50
Nodes (3): Contexto, Escopo, Proposal: Montador de Treino, Tela de Treino de Afinação e Modo Desafio

## Knowledge Gaps
- **250 isolated node(s):** `withSerwist`, `nextConfig`, `name`, `version`, `private` (+245 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `c()` connect `Etapa 1 — Requisitos funcionais` to `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA`, `Telas`, `delete`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **Why does `TelaPerfil()` connect `Telas` to `Etapa 1 — Requisitos funcionais`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Why does `TelaAcesso()` connect `delete` to `Telas`, `Etapa 1 — Requisitos funcionais`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `NOTE: This file should not be edited`, `withSerwist`, `nextConfig` to the rest of the system?**
  _251 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PRD — Kit de Ensaio do Coral` be split into smaller, more focused modules?**
  _Cohesion score 0.07684210526315789 - nodes in this community are weakly interconnected._
- **Should `design-system.md` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` be split into smaller, more focused modules?**
  _Cohesion score 0.0748663101604278 - nodes in this community are weakly interconnected._