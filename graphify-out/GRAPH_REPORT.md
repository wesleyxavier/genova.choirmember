# Graph Report - remover-mocks-e-integrar-dropbox  (2026-12-15)

## Corpus Check
- 108 files · ~48,747 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 693 nodes · 1242 edges · 47 communities (41 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3501a935`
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
- ManageScreen.tsx
- StorageProviderSelector.tsx
- RepertoireScreen.tsx
- use-user-role.ts
- presentation-sync.client.ts

## God Nodes (most connected - your core abstractions)
1. `Song` - 23 edges
2. `ISongRepository` - 19 edges
3. `useI18n()` - 19 edges
4. `Presentation` - 18 edges
5. `IStorageGateway` - 17 edges
6. `compilerOptions` - 16 edges
7. `IFileStorage` - 14 edges
8. `DropboxApiGateway` - 14 edges
9. `PRD — Kit de Ensaio do Coral` - 14 edges
10. `constructor()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `PresentationCardProps` --references--> `Presentation`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/PresentationCard.tsx → apps/web/src/domain/entities/choir.ts
- `SongCardProps` --references--> `Song`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/SongCard.tsx → apps/web/src/domain/entities/choir.ts
- `ManageScreen()` --calls--> `useStorageProviders()`  [EXTRACTED]
  apps/web/src/presentation/components/organisms/ManageScreen.tsx → apps/web/src/application/hooks/use-storage-providers.ts
- `useUserRole()` --calls--> `getUserRole()`  [EXTRACTED]
  apps/web/src/application/hooks/use-user-role.ts → apps/web/src/infrastructure/config/env.ts
- `HomeScreen()` --calls--> `useUserRole()`  [EXTRACTED]
  apps/web/src/presentation/components/organisms/HomeScreen.tsx → apps/web/src/application/hooks/use-user-role.ts

## Import Cycles
- None detected.

## Communities (47 total, 6 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.06
Nodes (35): HomeDataDto, LoadHomeUseCase, SavePresentationUseCase, SaveSongUseCase, ListRepertoireUseCase, RepertoireDataDto, choirRepository, fileStorage (+27 more)

### Community 1 - "design-system.md"
Cohesion: 0.06
Nodes (32): Comandos, Convenções, Delegation Rule (For Parent Agent), Fluxo de especificação, Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA, Propósito, ⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO, Regras de operação (+24 more)

### Community 2 - "Kit de Ensaio do Coral — IPB"
Cohesion: 0.17
Nodes (11): ArquivoMusica, Coral, LoopAB, Musica, Naipe, NAIPES, PapelMembro, Pasta (+3 more)

### Community 3 - "Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA"
Cohesion: 0.07
Nodes (13): createHandlerBoundToUrl(), deleteEntry(), getEndEntryFromIndex(), getFirstEntryByQueueName(), getLastEntryByQueueName(), getPrecacheKeyForUrl(), matchPrecache(), popEntry() (+5 more)

### Community 4 - "Telas"
Cohesion: 0.09
Nodes (14): DeleteSongPermanentlyUseCase, UploadFileInput, UploadFileUseCase, AUDIO_LABELS, AudioLabel, FileType, SongFile, IFileStorage (+6 more)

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
Nodes (25): DownloadStorageFileUseCase, ListStorageFilesUseCase, ListStorageProvidersUseCase, UploadStorageFileUseCase, downloadFileUseCase, dropboxGateway, dropboxUploadController, listFilesUseCase (+17 more)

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
Cohesion: 0.38
Nodes (7): cacheDidUpdate(), cachedResponseWillBeUsed(), expireEntries(), _getCacheExpiration(), _getDateHeaderTimestamp(), _isResponseDateFresh(), updateTimestamp()

### Community 17 - "layout.tsx"
Cohesion: 0.17
Nodes (13): SongStatus, Badge(), BadgeProps, VARIANT_CLASSES, Card(), CardProps, EmptyStateProps, PresentationCard() (+5 more)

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
Cohesion: 0.34
Nodes (7): DICTIONARIES, I18nContextValue, enUS, esES, ptBR, Locale, Translations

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
Cohesion: 0.19
Nodes (13): lora, metadata, nunito, redditMono, viewport, useUserRole(), I18nContext, I18nProvider() (+5 more)

### Community 40 - "ManageScreen.tsx"
Cohesion: 0.16
Nodes (10): deleteSongPermanentlyUseCase, loadHomeUseCase, savePresentationUseCase, Button(), ButtonProps, SIZE_CLASSES, VARIANT_CLASSES, FeedbackBanner() (+2 more)

### Community 41 - "StorageProviderSelector.tsx"
Cohesion: 0.33
Nodes (6): useStorageProviders(), ClientStorageProvider, resolveStorageSelection(), StorageSelectionState, StorageProviderSelector(), StorageProviderSelectorProps

### Community 42 - "RepertoireScreen.tsx"
Cohesion: 0.28
Nodes (5): listRepertoireUseCase, Input(), InputProps, EmptyState(), RepertoireScreen()

## Knowledge Gaps
- **218 isolated node(s):** `withSerwist`, `nextConfig`, `name`, `version`, `private` (+213 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `IFileStorage` connect `Telas` to `PRD — Kit de Ensaio do Coral`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Why does `Song` connect `PRD — Kit de Ensaio do Coral` to `layout.tsx`, `Telas`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **Why does `useI18n()` connect `delete` to `ManageScreen.tsx`, `layout.tsx`, `RepertoireScreen.tsx`, `StorageProviderSelector.tsx`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `NOTE: This file should not be edited`, `withSerwist`, `nextConfig` to the rest of the system?**
  _219 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PRD — Kit de Ensaio do Coral` be split into smaller, more focused modules?**
  _Cohesion score 0.05975485188968335 - nodes in this community are weakly interconnected._
- **Should `design-system.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` be split into smaller, more focused modules?**
  _Cohesion score 0.0748663101604278 - nodes in this community are weakly interconnected._