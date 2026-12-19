# Graph Report - repertorio-acoes-e-sync  (2026-12-15)

## Corpus Check
- 177 files · ~64,596 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1018 nodes · 1728 edges · 111 communities (83 shown, 28 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ae7172b6`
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
- idbPut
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
- container.ts
- useI18n
- getDb
- design-system.md
- StorageProviderSelector.tsx
- presentation-sync.client.ts
- delete
- concept.md
- concept.md
- concept.md
- layout.tsx
- RepertoireScreen.tsx
- ADDED Requirements
- ADDED Requirements
- tasks.md
- tasks.md
- Requirement: Fidelidade Visual Completa ao Design "Alvorada Arcade"
- Proposal — Suite E2E para Criação de Dados de Teste
- ADDED Requirements
- Proposal — Padronização em Inglês, i18n (pt-BR/en-US/es-ES) e Componentes Atômicos
- Proposal — Remover Mocks Estáticos e Integrar Dropbox API
- tasks.md
- UC-01: Troca de Idioma (i18n `pt-BR` / `en-US` / `es-ES`)
- use-cases.md
- Proposal — Restaurar Design Completo "Alvorada Arcade"
- tasks.md
- design.md
- use-cases.md
- design.md
- ux-design.md
- design.md
- ux-design.md
- concept.md
- design.md
- use-cases.md
- ux-design.md
- ux-design.md
- design.md
- ux-design.md
- use-cases.md
- ux-design.md
- concept.md
- design.md
- ux-design.md
- tasks.md
- Proposal — Ações e Sincronização na Tela de Repertório
- use-cases.md
- concept.md
- design.md
- ux-design.md
- concept.md
- design.md
- use-cases.md
- concept.md
- design.md
- use-cases.md
- ux-design.md
- IndexedDbPresentationRepository
- IndexedDbFileStorage
- Badge.tsx
- Proposal — Ações e Sincronização na Tela de Repertório
- concept.md
- design.md
- use-cases.md
- ux-design.md

## God Nodes (most connected - your core abstractions)
1. `Song` - 34 edges
2. `useI18n()` - 33 edges
3. `Presentation` - 27 edges
4. `ISongRepository` - 22 edges
5. `IFileStorage` - 21 edges
6. `GoogleDriveApiGateway` - 20 edges
7. `IStorageGateway` - 19 edges
8. `IPresentationRepository` - 16 edges
9. `compilerOptions` - 16 edges
10. `useUserRole()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `BuildHumanStorageKeyInput` --references--> `AudioLabel`  [EXTRACTED]
  apps/web/src/domain/services/storage-path.service.ts → apps/web/src/domain/constants/choir.constants.ts
- `PresentationCardProps` --references--> `Presentation`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/PresentationCard.tsx → apps/web/src/domain/entities/choir.ts
- `RepertoireFiltersProps` --references--> `Presentation`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/RepertoireFilters.tsx → apps/web/src/domain/entities/choir.ts
- `SongCardProps` --references--> `Song`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/SongCard.tsx → apps/web/src/domain/entities/choir.ts
- `ManageScreen()` --calls--> `useStorageProviders()`  [EXTRACTED]
  apps/web/src/presentation/components/organisms/ManageScreen.tsx → apps/web/src/application/hooks/use-storage-providers.ts

## Import Cycles
- None detected.

## Communities (111 total, 28 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.11
Nodes (17): LoadHomeUseCase, SavePresentationUseCase, ListRepertoireUseCase, RepertoireDataDto, GroupedSongEntries, inferMimeType(), parseEntryPath(), StorageEntryDto (+9 more)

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
Cohesion: 0.18
Nodes (3): IFileStorage, CompositeFileStorage, MemoryFileStorage

### Community 5 - "Etapa 1 — Requisitos funcionais"
Cohesion: 0.19
Nodes (22): c(), cacheMatch(), cachePut(), _ensureResponseSafeToCache(), fetch(), fetchAndCachePut(), findMatchingRoute(), getCacheKey() (+14 more)

### Community 6 - "Métricas, riscos e questões em aberto"
Cohesion: 0.06
Nodes (31): dependencies, lucide-react, next, pdfjs-dist, react, react-dom, serwist, @serwist/next (+23 more)

### Community 7 - "AGENTS.md"
Cohesion: 0.12
Nodes (12): choirRepository, deleteSongPermanentlyUseCase, dropboxFileStorage, googleDriveFileStorage, listRepertoireUseCase, presentationRepository, savePresentationUseCase, saveSongUseCase (+4 more)

### Community 8 - "ADDED Requirements"
Cohesion: 0.05
Nodes (29): DownloadStorageFileUseCase, ListStorageFilesUseCase, ListStorageProvidersUseCase, UploadStorageFileUseCase, downloadUseCasesByProvider, dropboxGateway, dropboxUploadController, googleDriveGateway (+21 more)

### Community 9 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 10 - "idbPut"
Cohesion: 0.06
Nodes (31): Acesso, App montador de treino (desktop), Arquitetura e stack, Escopo por etapas, Estudo da música, Etapa 1 — Requisitos funcionais, Etapa 2 — Requisitos funcionais, Etapa 3 — Requisitos funcionais (login por convite) (+23 more)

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
Cohesion: 0.26
Nodes (8): IndexedDbChoirRepository, idbDelete(), idbGet(), idbGetAll(), idbPut(), openChoirDb(), STORES, IndexedDbFileStorage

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
Cohesion: 0.16
Nodes (14): lora, metadata, nunito, redditMono, viewport, DICTIONARIES, I18nContext, I18nContextValue (+6 more)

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

### Community 40 - "useI18n"
Cohesion: 0.18
Nodes (17): useUserRole(), UserRole, classifySongBadge(), getUserRole(), FeedbackBanner(), FeedbackBannerProps, BottomNav(), BottomNavProps (+9 more)

### Community 41 - "getDb"
Cohesion: 0.18
Nodes (13): addEntry(), b(), get(), getAllEntriesByQueueName(), getDb(), getEntryCountByQueueName(), getFirstEntryId(), _getId() (+5 more)

### Community 42 - "design-system.md"
Cohesion: 0.18
Nodes (16): HomeDataDto, loadHomeUseCase, Song, DomainError, FileLimitError, computeSongStatus(), listPendingAttention(), normalizeSearchText() (+8 more)

### Community 47 - "delete"
Cohesion: 0.22
Nodes (9): delete(), deleteCacheAndMetadata(), deleteEntry(), h(), handleActivate(), l(), popEntry(), _removeEntry() (+1 more)

### Community 48 - "concept.md"
Cohesion: 0.22
Nodes (8): Arquitetura Macro, Fora de Escopo, Funcionalidades por Área, Jornadas de Usuário, Mapa Funcional, Riscos Iniciais, Viabilidade, Visão

### Community 49 - "concept.md"
Cohesion: 0.22
Nodes (8): Arquitetura Macro, Fora de Escopo, Funcionalidades por Área, Jornadas de Usuário, Mapa Funcional, Riscos Iniciais, Viabilidade, Visão

### Community 50 - "concept.md"
Cohesion: 0.22
Nodes (8): Arquitetura Macro, Fora de Escopo, Funcionalidades por Área, Jornadas de Usuário, Mapa Funcional, Riscos Iniciais, Viabilidade, Visão

### Community 53 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): Purpose, Requirement: Configurador de Provedores de Storage, Requirement: Integração Dropbox API v2 e Sync via Web Worker + Rust WASM (`worker/`), Requirement: Remoção de Mocks Estáticos, Requirements, Scenario: Nenhum provedor configurado, Scenario: Primeira abertura com banco vazio, storage-dropbox Specification

### Community 54 - "ADDED Requirements"
Cohesion: 0.25
Nodes (7): ADDED Requirements, Requirement: Configurador de Provedores de Storage, Requirement: Integração Dropbox API v2 e Sync via Web Worker + Rust WASM (`worker/`), Requirement: Remoção de Mocks Estáticos, Scenario: Nenhum provedor configurado, Scenario: Primeira abertura com banco vazio, Spec — Storage Dropbox, Configurador e Sync em Background

### Community 55 - "tasks.md"
Cohesion: 0.25
Nodes (7): code-standards-and-i18n Specification, Purpose, Requirement: Componentização Atômica React, Requirement: Nomenclatura 100% em Inglês, Requirement: Suporte i18n em 3 Idiomas (`pt-BR`, `en-US`, `es-ES`), Requirements, Scenario: Troca de idioma para inglês ou espanhol

### Community 56 - "tasks.md"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Componentização Atômica React, Requirement: Nomenclatura 100% em Inglês, Requirement: Suporte i18n em 3 Idiomas (`pt-BR`, `en-US`, `es-ES`), Scenario: Troca de idioma para inglês ou espanhol, Spec — Padrões de Código (Inglês), i18n e Componentes Atômicos

### Community 57 - "Requirement: Fidelidade Visual Completa ao Design "Alvorada Arcade""
Cohesion: 0.14
Nodes (16): SongStatus, useI18n(), LanguageSelector(), OPTIONS, PresentationCard(), PresentationCardProps, RepertoireFilters(), RepertoireFiltersProps (+8 more)

### Community 58 - "Proposal — Suite E2E para Criação de Dados de Teste"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Documentação Obrigatória (`README.md` e `AGENTS.md`), 2. Refatoração 100% Inglês (`domain/`, `application/`, `infrastructure/`, `di/`), 3. Sistema i18n (`pt-BR`, `en-US`, `es-ES`) + Componentes Atômicos, 4. Testes & Archive

### Community 59 - "ADDED Requirements"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Remoção de Mocks & Configurador de Storage, 2. BFF Clean Architecture + Dropbox API (`src/server/`), 3. Web Worker + Rust WASM (`worker/`), 4. Testes & Archive

### Community 60 - "Proposal — Padronização em Inglês, i18n (pt-BR/en-US/es-ES) e Componentes Atômicos"
Cohesion: 0.33
Nodes (5): e2e-test-data Specification, Purpose, Requirement: População de Dados via Fluxo Real E2E, Requirements, Scenario: E2E cria apresentação e música e valida no Repertório

### Community 61 - "Proposal — Remover Mocks Estáticos e Integrar Dropbox API"
Cohesion: 0.40
Nodes (4): Out of Scope, Proposal — Suite E2E para Criação de Dados de Teste, What Changes, Why

### Community 62 - "tasks.md"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: População de Dados via Fluxo Real E2E, Scenario: E2E cria apresentação e música e valida no Repertório, Spec — E2E Criação de Dados de Teste

### Community 63 - "UC-01: Troca de Idioma (i18n `pt-BR` / `en-US` / `es-ES`)"
Cohesion: 0.40
Nodes (4): Out of Scope, Proposal — Padronização em Inglês, i18n (pt-BR/en-US/es-ES) e Componentes Atômicos, What Changes, Why

### Community 64 - "use-cases.md"
Cohesion: 0.40
Nodes (4): Out of Scope, Proposal — Remover Mocks Estáticos e Integrar Dropbox API, What Changes, Why

### Community 65 - "Proposal — Restaurar Design Completo "Alvorada Arcade""
Cohesion: 0.18
Nodes (10): Purpose, Requirement: Pastas Humanas por Música (Padrão) ou Apresentação (Opcional), Requirement: Provedor Google Drive via Service Account, Requirement: Reconhecimento Automático de Naipe e Tipo pelo Nome, Requirements, Scenario: Apresentação especial com pasta própria, Scenario: Detecção automática pelo nome do arquivo/pasta, Scenario: Dropbox e Google Drive ativos simultaneamente (+2 more)

### Community 66 - "tasks.md"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Pastas Humanas por Música (Padrão) ou Apresentação (Opcional), Requirement: Provedor Google Drive via Service Account, Requirement: Reconhecimento Automático de Naipe e Tipo pelo Nome, Scenario: Apresentação especial com pasta própria, Scenario: Detecção automática pelo nome do arquivo/pasta, Scenario: Dropbox e Google Drive ativos simultaneamente, Scenario: Música cadastrada diretamente sem pasta de apresentação (+1 more)

### Community 67 - "design.md"
Cohesion: 0.50
Nodes (3): 0. Branch, 1. Suite E2E Playwright (`apps/web/e2e/etapa1.spec.ts`), 2. Archive & PR

### Community 68 - "use-cases.md"
Cohesion: 0.50
Nodes (3): Cenários de Teste — Frontend E2E, Cenários de Teste — Frontend Unit, UC-01: Troca de Idioma (i18n `pt-BR` / `en-US` / `es-ES`)

### Community 69 - "design.md"
Cohesion: 0.50
Nodes (3): UC-01: Configurador de Storage e Criação de Apresentação, UC-02: Upload e Leitura de Músicas no Dropbox, UC-03: Download em Background (Web Worker + Rust WASM `worker/`)

### Community 73 - "concept.md"
Cohesion: 0.27
Nodes (4): SaveSongUseCase, SaveSongDto, ValidationError, ISongRepository

### Community 74 - "design.md"
Cohesion: 0.35
Nodes (9): UploadFileInput, AUDIO_LABELS, AudioLabel, FileType, SongFile, formatFileSize(), DetectedVoiceLabelResult, ManageSongForm() (+1 more)

### Community 75 - "use-cases.md"
Cohesion: 0.29
Nodes (6): alvorada-arcade-design Specification, Purpose, Requirement: Fidelidade Visual Completa ao Design "Alvorada Arcade", Requirements, Scenario: Início Regente e Coralista com layout Alvorada Arcade, Scenario: Repertório e Gerenciar com layout Alvorada Arcade

### Community 77 - "ux-design.md"
Cohesion: 0.33
Nodes (5): ADDED Requirements, Requirement: Fidelidade Visual Completa ao Design "Alvorada Arcade", Scenario: Início Regente e Coralista com layout Alvorada Arcade, Scenario: Repertório e Gerenciar com layout Alvorada Arcade, Spec — Restauração Fiel do Design "Alvorada Arcade"

### Community 79 - "ux-design.md"
Cohesion: 0.40
Nodes (3): ButtonProps, SIZE_CLASSES, VARIANT_CLASSES

### Community 81 - "use-cases.md"
Cohesion: 0.40
Nodes (4): 0. Branch, 1. Backend BFF Google Drive (Service Account + Clean Architecture), 2. Frontend & i18n, 3. Testes, Documentação & PR

### Community 83 - "concept.md"
Cohesion: 0.33
Nodes (6): useStorageProviders(), fileStorage, ClientStorageProvider, resolveStorageSelection(), StorageSelectionState, StorageProviderSelectorProps

### Community 84 - "design.md"
Cohesion: 0.50
Nodes (3): Proposal — Integrar Google Drive como Provedor de Storage, What Changes, Why

### Community 85 - "ux-design.md"
Cohesion: 0.50
Nodes (3): Proposal — Restaurar Design Completo "Alvorada Arcade", What Changes, Why

### Community 87 - "tasks.md"
Cohesion: 0.50
Nodes (3): 0. Branch, 1. Restaurar Design "Alvorada Arcade" em Componentes Atômicos (Inglês + i18n), 2. Testes & Verificação Visual

### Community 96 - "concept.md"
Cohesion: 0.20
Nodes (9): Purpose, repertoire-actions Specification, Requirement: Botão `+ Mais músicas` Fiel ao Design Alvorada Arcade, Requirement: Docker Compose com `.env` e Script de Deploy Fly.io, Requirement: Sincronização com Provedores de Storage no `/repertorio`, Requirements, Scenario: Repertório vazio em modo regente, Scenario: Sincronizar músicas da nuvem (+1 more)

### Community 97 - "design.md"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Botão `+ Mais músicas` Fiel ao Design Alvorada Arcade, Requirement: Docker Compose com `.env` e Script de Deploy Fly.io, Requirement: Sincronização com Provedores de Storage no `/repertorio`, Scenario: Repertório vazio em modo regente, Scenario: Sincronizar músicas da nuvem, Scenario: Subir container local e publicar no Fly.io, Spec — Ações e Sincronização na Tela `/repertorio`

### Community 98 - "use-cases.md"
Cohesion: 0.46
Nodes (6): buildHumanStorageKey(), BuildHumanStorageKeyInput, detectVoiceLabelFromPath(), hasToken(), normalizeForMatch(), sanitizeFolderName()

### Community 99 - "ux-design.md"
Cohesion: 0.40
Nodes (4): Card(), CardProps, EmptyState(), EmptyStateProps

### Community 102 - "IndexedDbFileStorage"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Sync & Use Case, 2. UI Alvorada Arcade (`/repertorio`) + i18n, 3. Infraestrutura Docker Compose & Fly.io, 4. Testes, Arquivamento & PR

### Community 103 - "Badge.tsx"
Cohesion: 0.50
Nodes (3): Badge(), BadgeProps, VARIANT_CLASSES

### Community 104 - "Proposal — Ações e Sincronização na Tela de Repertório"
Cohesion: 0.50
Nodes (3): Proposal — Ações e Sincronização na Tela de Repertório, What Changes, Why

## Knowledge Gaps
- **349 isolated node(s):** `withSerwist`, `nextConfig`, `name`, `version`, `private` (+344 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `IFileStorage` connect `Telas` to `AGENTS.md`, `concept.md`, `design.md`, `layout.tsx`, `layout.tsx`, `Proposal — Ações e Sincronização na Tela de Repertório`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Why does `CompositeFileStorage` connect `Telas` to `AGENTS.md`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Why does `Presentation` connect `PRD — Kit de Ensaio do Coral` to `IndexedDbPresentationRepository`, `design-system.md`, `design.md`, `layout.tsx`, `Requirement: Fidelidade Visual Completa ao Design "Alvorada Arcade"`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **What connects `NOTE: This file should not be edited`, `withSerwist`, `nextConfig` to the rest of the system?**
  _350 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PRD — Kit de Ensaio do Coral` be split into smaller, more focused modules?**
  _Cohesion score 0.10993657505285412 - nodes in this community are weakly interconnected._
- **Should `design-system.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` be split into smaller, more focused modules?**
  _Cohesion score 0.08045977011494253 - nodes in this community are weakly interconnected._