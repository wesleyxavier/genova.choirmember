# Graph Report - configuracoes-storage-e-abas-gerenciar  (2026-12-16)

## Corpus Check
- 216 files · ~80,185 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1229 nodes · 2186 edges · 136 communities (104 shown, 32 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3de3d009`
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
- choir.constants.ts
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
- IStorageGateway
- google-drive-api.gateway.ts
- presentation-sync.client.ts
- delete
- concept.md
- concept.md
- concept.md
- storage-provider.entity.ts
- RepertoireScreen.tsx
- ADDED Requirements
- ADDED Requirements
- tasks.md
- tasks.md
- DropboxApiGateway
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
- manage-upload-ux Specification
- ListStorageProvidersUseCase
- use-cases.md
- ux-design.md
- ux-design.md
- design.md
- ux-design.md
- use-cases.md
- ux-design.md
- ADDED Requirements
- design.md
- ux-design.md
- tasks.md
- tasks.md
- use-cases.md
- concept.md
- design.md
- ux-design.md
- concept.md
- design.md
- use-cases.md
- concept.md
- design.md
- Proposal — Drag & Drop, Seletor de Pastas e Upload Direto no Gerenciar
- ux-design.md
- use-cases.md
- IndexedDbFileStorage
- concept.md
- Proposal — Ações e Sincronização na Tela de Repertório
- concept.md
- design.md
- use-cases.md
- ux-design.md
- design.md
- ux-design.md
- container.ts
- use-storage-providers.ts
- CompositeFileStorage
- ADDED Requirements
- DropboxFileStorage
- Song
- RepertoireScreen.tsx
- choir.ts
- save-song.usecase.ts
- choir.constants.ts
- google-drive-api.gateway.ts
- sync-repertoire-from-storage.usecase.ts
- Presentation
- container.ts
- Requirements
- ADDED Requirements
- tasks.md
- SongViewerModal.tsx
- Proposal — Menu Consistente, Configurações Globais de Storage e Abas em Gerenciar
- design.md

## God Nodes (most connected - your core abstractions)
1. `useI18n()` - 47 edges
2. `Song` - 46 edges
3. `Presentation` - 33 edges
4. `ISongRepository` - 27 edges
5. `GoogleDriveApiGateway` - 27 edges
6. `IFileStorage` - 24 edges
7. `IStorageGateway` - 22 edges
8. `IPresentationRepository` - 21 edges
9. `parseToStandardHierarchy()` - 18 edges
10. `Choir` - 17 edges

## Surprising Connections (you probably didn't know these)
- `ParsedAudioEntry` --references--> `AudioLabel`  [EXTRACTED]
  apps/web/src/domain/services/folder-hierarchy-parser.service.ts → apps/web/src/domain/constants/choir.constants.ts
- `StandardTrackItem` --references--> `AudioLabel`  [EXTRACTED]
  apps/web/src/domain/services/folder-hierarchy-parser.service.ts → apps/web/src/domain/constants/choir.constants.ts
- `PresentationCardProps` --references--> `Presentation`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/PresentationCard.tsx → apps/web/src/domain/entities/choir.ts
- `SongViewerModalProps` --references--> `Song`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/SongViewerModal.tsx → apps/web/src/domain/entities/choir.ts
- `PresentationCard()` --calls--> `useI18n()`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/PresentationCard.tsx → apps/web/src/i18n/use-i18n.ts

## Import Cycles
- None detected.

## Communities (136 total, 32 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.16
Nodes (7): LoadHomeUseCase, ImportFolderResult, ListRepertoireUseCase, RepertoireDataDto, Choir, IChoirRepository, IPresentationRepository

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
Cohesion: 0.10
Nodes (5): IFileStorage, CompositeFileStorage, DropboxFileStorage, GoogleDriveFileStorage, MemoryFileStorage

### Community 5 - "Etapa 1 — Requisitos funcionais"
Cohesion: 0.19
Nodes (22): c(), cacheMatch(), cachePut(), _ensureResponseSafeToCache(), fetch(), fetchAndCachePut(), findMatchingRoute(), getCacheKey() (+14 more)

### Community 6 - "Métricas, riscos e questões em aberto"
Cohesion: 0.06
Nodes (31): dependencies, lucide-react, next, pdfjs-dist, react, react-dom, serwist, @serwist/next (+23 more)

### Community 7 - "choir.constants.ts"
Cohesion: 0.09
Nodes (42): createSongPdfFile(), doesPdfMatchSong(), ImportFolderInput, ImportFolderUseCase, normalizeName(), stripPdfExtension(), UploadedPdfRef, AUDIO_LABELS (+34 more)

### Community 8 - "ADDED Requirements"
Cohesion: 0.10
Nodes (13): createFolderController, createFolderUseCasesByProvider, downloadUseCasesByProvider, dropboxGateway, dropboxUploadController, googleDriveGateway, googleDriveUploadController, listProvidersUseCase (+5 more)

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
Cohesion: 0.14
Nodes (21): CreateFolderResult, extractUniqueFolders(), StorageFolderEntry, trimSlashes(), useStorageFolders(), formatFileSize(), useI18n(), LanguageSelector() (+13 more)

### Community 41 - "getDb"
Cohesion: 0.18
Nodes (13): addEntry(), b(), get(), getAllEntriesByQueueName(), getDb(), getEntryCountByQueueName(), getFirstEntryId(), _getId() (+5 more)

### Community 42 - "IStorageGateway"
Cohesion: 0.19
Nodes (6): CreateStorageFolderUseCase, DownloadStorageFileUseCase, ListStorageFilesUseCase, StorageFileEntry, StorageProvider, IStorageGateway

### Community 43 - "google-drive-api.gateway.ts"
Cohesion: 0.20
Nodes (9): folder-import-and-themes Specification, Purpose, Requirement: Edição, Drag & Drop Interno e Trava de Hierarquia no Modal, Requirement: Organizar Músicas em Temas/Apresentações Após Importação, Requirement: Seleção de Pasta e Conversão para o Padrão (Tema ou Avulso), Requirements, Scenario: Alerta quando música avulsa não tem letra nem partitura, Scenario: Editar, criar pasta e arrastar faixa no modal (+1 more)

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

### Community 51 - "storage-provider.entity.ts"
Cohesion: 0.21
Nodes (4): StorageProviderId, StorageCreateFolderController, StorageDownloadController, StorageListController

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

### Community 73 - "manage-upload-ux Specification"
Cohesion: 0.25
Nodes (7): manage-upload-ux Specification, Purpose, Requirement: Drag & Drop, Múltiplos PDFs e Lista Dinâmica de Arquivos Enviados, Requirement: Seletor e Modal Explorador de Pastas (Dropbox / Google Drive), Requirements, Scenario: Arrastar múltiplos PDFs e áudios na música, Scenario: Regente navega, cria ou deixa pasta padrão snake_case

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

### Community 83 - "ADDED Requirements"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Drag & Drop, Múltiplos PDFs e Lista Dinâmica de Arquivos Enviados, Requirement: Seletor e Modal Explorador de Pastas (Dropbox / Google Drive), Scenario: Arrastar múltiplos PDFs e áudios na música, Scenario: Regente navega, cria ou deixa pasta padrão snake_case, Spec — UX de Upload e Seleção de Pastas no `/gerenciar`

### Community 84 - "design.md"
Cohesion: 0.50
Nodes (3): Proposal — Integrar Google Drive como Provedor de Storage, What Changes, Why

### Community 85 - "ux-design.md"
Cohesion: 0.50
Nodes (3): Proposal — Restaurar Design Completo "Alvorada Arcade", What Changes, Why

### Community 87 - "tasks.md"
Cohesion: 0.50
Nodes (3): 0. Branch, 1. Restaurar Design "Alvorada Arcade" em Componentes Atômicos (Inglês + i18n), 2. Testes & Verificação Visual

### Community 88 - "tasks.md"
Cohesion: 0.40
Nodes (4): 0. Branch, 1. Seletor de Pastas Existentes (Dropbox & Google Drive), 2. Drag & Drop + Upload Direto em `Nova Música`, 3. Testes, Arquivamento & PR

### Community 96 - "concept.md"
Cohesion: 0.20
Nodes (9): Purpose, repertoire-actions Specification, Requirement: Botão `+ Mais músicas` Fiel ao Design Alvorada Arcade, Requirement: Docker Compose com `.env` e Script de Deploy Fly.io, Requirement: Sincronização com Provedores de Storage no `/repertorio`, Requirements, Scenario: Repertório vazio em modo regente, Scenario: Sincronizar músicas da nuvem (+1 more)

### Community 97 - "design.md"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Botão `+ Mais músicas` Fiel ao Design Alvorada Arcade, Requirement: Docker Compose com `.env` e Script de Deploy Fly.io, Requirement: Sincronização com Provedores de Storage no `/repertorio`, Scenario: Repertório vazio em modo regente, Scenario: Sincronizar músicas da nuvem, Scenario: Subir container local e publicar no Fly.io, Spec — Ações e Sincronização na Tela `/repertorio`

### Community 98 - "Proposal — Drag & Drop, Seletor de Pastas e Upload Direto no Gerenciar"
Cohesion: 0.50
Nodes (3): Proposal — Drag & Drop, Seletor de Pastas e Upload Direto no Gerenciar, What Changes, Why

### Community 99 - "ux-design.md"
Cohesion: 0.24
Nodes (7): Badge(), BadgeProps, VARIANT_CLASSES, Card(), CardProps, PresentationCard(), PresentationCardProps

### Community 102 - "IndexedDbFileStorage"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Sync & Use Case, 2. UI Alvorada Arcade (`/repertorio`) + i18n, 3. Infraestrutura Docker Compose & Fly.io, 4. Testes, Arquivamento & PR

### Community 104 - "Proposal — Ações e Sincronização na Tela de Repertório"
Cohesion: 0.50
Nodes (3): Proposal — Ações e Sincronização na Tela de Repertório, What Changes, Why

### Community 114 - "container.ts"
Cohesion: 0.11
Nodes (21): setActiveStorageProvider(), useStorageProviders(), fileStorage, importFolderUseCase, savePresentationUseCase, saveSongUseCase, uploadFileUseCase, FolderImportEntry (+13 more)

### Community 115 - "use-storage-providers.ts"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Edição, Drag & Drop Interno e Trava de Hierarquia no Modal, Requirement: Organizar Músicas em Temas/Apresentações Após Importação, Requirement: Seleção de Pasta e Conversão para o Padrão (Tema ou Avulso), Scenario: Alerta quando música avulsa não tem letra nem partitura, Scenario: Editar, criar pasta e arrastar faixa no modal, Scenario: Vincular músicas importadas a um Tema, Spec — Importação de Pasta com Modal de Hierarquia Padrão

### Community 116 - "CompositeFileStorage"
Cohesion: 0.40
Nodes (4): Padrões Suportados, Proposal — Importação de Pasta com Modal de Hierarquia Padrão (Drag & Drop Interno), What Changes, Why

### Community 117 - "ADDED Requirements"
Cohesion: 0.40
Nodes (4): 0. Branch, 1. Parser para o Padrão Único & Use Case, 2. Botão Selecionar Pasta + Modal Interativo (Drag & Drop Interno) + Temas + Alerta, 3. Testes, Arquivamento & PR

### Community 119 - "Song"
Cohesion: 0.12
Nodes (8): DeleteSongPermanentlyUseCase, LinkSongsToPresentationInput, LinkSongsToPresentationResult, LinkSongsToPresentationUseCase, Song, ISongRepository, IndexedDbSongRepository, SongCardProps

### Community 120 - "RepertoireScreen.tsx"
Cohesion: 0.23
Nodes (14): useUserRole(), UserRole, classifySongBadge(), getUserRole(), BottomNav(), BottomNavProps, resolveActiveTab(), RepertoireScreen() (+6 more)

### Community 122 - "choir.ts"
Cohesion: 0.25
Nodes (12): HomeDataDto, computeSongStatus(), listPendingAttention(), PendingSong, SongStatus, summarizeAudioTracks(), validateFileUpload(), HomeChoristerSection() (+4 more)

### Community 123 - "save-song.usecase.ts"
Cohesion: 0.17
Nodes (8): SavePresentationUseCase, SaveSongUseCase, PresentationStatus, SavePresentationDto, SaveSongDto, DomainError, FileLimitError, ValidationError

### Community 124 - "choir.constants.ts"
Cohesion: 0.26
Nodes (13): UploadFileInput, UploadFileUseCase, AudioLabel, FileType, SongFile, BuildHumanStorageKeyInput, DetectedVoiceLabelResult, detectVoiceLabelFromPath() (+5 more)

### Community 125 - "google-drive-api.gateway.ts"
Cohesion: 0.19
Nodes (7): UploadStorageFileUseCase, UploadStorageFileInput, UploadStorageFileResult, DropboxListFolderResponse, GoogleDriveFileItem, GoogleDriveListResponse, DropboxUploadController

### Community 126 - "sync-repertoire-from-storage.usecase.ts"
Cohesion: 0.20
Nodes (8): GroupedSongEntries, inferMimeType(), parseEntryPath(), StorageEntryDto, StorageProviderDto, SyncRepertoireFromStorageUseCase, SyncRepertoireResult, normalizeSearchText()

### Community 127 - "Presentation"
Cohesion: 0.24
Nodes (6): linkSongsToPresentationUseCase, Presentation, IndexedDbPresentationRepository, RepertoireFiltersProps, ThemeOrganizerSection(), ThemeOrganizerSectionProps

### Community 128 - "container.ts"
Cohesion: 0.20
Nodes (9): choirRepository, deleteSongPermanentlyUseCase, dropboxFileStorage, googleDriveFileStorage, listRepertoireUseCase, loadHomeUseCase, presentationRepository, songRepository (+1 more)

### Community 129 - "Requirements"
Cohesion: 0.20
Nodes (9): manage-navigation-and-settings Specification, Purpose, Requirement: Configurações Globais de Provedor de Storage, Requirement: Menu e Cabeçalho Consistentes em Todas as Telas, Requirement: Separação por Abas em `/gerenciar`, Requirements, Scenario: Navegação mantém cabeçalho e menu fixos, Scenario: Regente alterna entre Músicas, Importar Pasta e Apresentações (+1 more)

### Community 130 - "ADDED Requirements"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Configurações Globais de Provedor de Storage, Requirement: Menu e Cabeçalho Consistentes em Todas as Telas, Requirement: Separação por Abas em `/gerenciar`, Scenario: Navegação mantém cabeçalho e menu fixos, Scenario: Regente alterna entre Músicas, Importar Pasta e Apresentações, Scenario: Regente define provedor padrão em Configurações, Spec — Menu Consistente, Configurações Globais e Abas em `/gerenciar`

### Community 131 - "tasks.md"
Cohesion: 0.40
Nodes (4): 0. Branch, 1. Menu Consistente & Configurações Globais (`/configuracoes`), 2. Abas Claras em `/gerenciar` + i18n, 3. Testes, Arquivamento & PR

### Community 132 - "SongViewerModal.tsx"
Cohesion: 0.67
Nodes (3): hasMissingStandalonePdfs(), SongViewerModal(), SongViewerModalProps

### Community 133 - "Proposal — Menu Consistente, Configurações Globais de Storage e Abas em Gerenciar"
Cohesion: 0.50
Nodes (3): Proposal — Menu Consistente, Configurações Globais de Storage e Abas em Gerenciar, What Changes, Why

## Knowledge Gaps
- **406 isolated node(s):** `withSerwist`, `nextConfig`, `name`, `version`, `private` (+401 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **32 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `IFileStorage` connect `Telas` to `PRD — Kit de Ensaio do Coral`, `choir.constants.ts`, `layout.tsx`, `Song`, `choir.constants.ts`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **Why does `Song` connect `Song` to `PRD — Kit de Ensaio do Coral`, `SongViewerModal.tsx`, `choir.constants.ts`, `useI18n`, `layout.tsx`, `container.ts`, `RepertoireScreen.tsx`, `choir.ts`, `save-song.usecase.ts`, `choir.constants.ts`, `sync-repertoire-from-storage.usecase.ts`, `Presentation`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Why does `Presentation` connect `Presentation` to `PRD — Kit de Ensaio do Coral`, `ux-design.md`, `choir.constants.ts`, `useI18n`, `layout.tsx`, `Song`, `choir.ts`, `save-song.usecase.ts`, `choir.constants.ts`, `sync-repertoire-from-storage.usecase.ts`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `NOTE: This file should not be edited`, `withSerwist`, `nextConfig` to the rest of the system?**
  _407 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `design-system.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` be split into smaller, more focused modules?**
  _Cohesion score 0.08045977011494253 - nodes in this community are weakly interconnected._
- **Should `Telas` be split into smaller, more focused modules?**
  _Cohesion score 0.10080645161290322 - nodes in this community are weakly interconnected._