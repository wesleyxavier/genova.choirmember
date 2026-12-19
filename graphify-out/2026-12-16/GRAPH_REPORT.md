# Graph Report - migracao-mongodb-drive-pin  (2026-12-16)

## Corpus Check
- 290 files · ~102,429 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1729 nodes · 3590 edges · 174 communities (138 shown, 36 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `929b0a44`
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
- opus-wasm.encoder.ts
- mongodb-repositories.spec.ts
- route.ts
- MongoSongRepository
- mongodb-drive-connection.repository.ts
- Etapas de Implementação (Ordem Reordenada)
- HttpNoticeRepository
- page.tsx
- route.ts
- LocalDiskStorageGateway
- Notice
- ⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO
- page.tsx
- MongoChoirRepository
- tasks.md
- Casos de Uso — Kit de Ensaio v3 (Etapa 1 Completa)
- concept.md
- Requirement: Persistência server-side no MongoDB Atlas
- lib.rs
- Telas
- collect_c_files
- Kit de Ensaio do Coral — Casos de uso para testes E2E (Etapa 1)
- proposal.md
- Requirement: Autenticação do Regente por PIN via iron-session
- MongoRateLimitStore
- Etapa 1 — Requisitos funcionais
- design.md
- Requirement: Naipes cadastráveis e perfil do coral em Configurações
- Requirement: Importação com revisão e conversão Opus via Rust WebAssembly
- Requirement: Navegação e Telas da Etapa 1 com nova identidade visual
- Requirement: Integração Google Drive via StorageProvider sem Playground
- UX Design — Kit de Ensaio v3 (Etapa 1 Completa)
- listPendingAttention
- Métricas, riscos e questões em aberto
- MODIFIED Requirements
- Etapa 2 — Requisitos funcionais

## God Nodes (most connected - your core abstractions)
1. `useI18n()` - 81 edges
2. `Song` - 78 edges
3. `Presentation` - 59 edges
4. `useUserRole()` - 38 edges
5. `Choir` - 35 edges
6. `ISongRepository` - 33 edges
7. `requireConductorSession()` - 32 edges
8. `IPresentationRepository` - 27 edges
9. `GoogleDriveApiGateway` - 27 edges
10. `IStorageGateway` - 26 edges

## Surprising Connections (you probably didn't know these)
- `PresentationCardProps` --references--> `Presentation`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/PresentationCard.tsx → apps/web/src/domain/entities/choir.ts
- `LanguageSelector()` --calls--> `useI18n()`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/LanguageSelector.tsx → apps/web/src/i18n/use-i18n.ts
- `PresentationCard()` --calls--> `useI18n()`  [EXTRACTED]
  apps/web/src/presentation/components/molecules/PresentationCard.tsx → apps/web/src/i18n/use-i18n.ts
- `GET()` --calls--> `requireConductorSession()`  [EXTRACTED]
  apps/web/src/app/api/drive/connect/route.ts → apps/web/src/lib/auth/regente.ts
- `makeAuthedRequest()` --calls--> `buildRegenteSessionOptions()`  [EXTRACTED]
  apps/web/src/app/api/import/google-drive/route.spec.ts → apps/web/src/lib/auth/regente.ts

## Import Cycles
- None detected.

## Communities (174 total, 36 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.12
Nodes (16): HomeDataDto, RepertoireDataDto, GroupedSongEntries, inferMimeType(), parseEntryPath(), StorageEntryDto, StorageProviderDto, SyncRepertoireFromStorageUseCase (+8 more)

### Community 1 - "design-system.md"
Cohesion: 0.18
Nodes (11): Como rodar localmente, Convenções, Estrutura do repositório, Identidade visual, Kit de Ensaio do Coral — IPB, O que o app faz, Pacote de treino (etapa 2), Pré-requisitos (+3 more)

### Community 2 - "Kit de Ensaio do Coral — IPB"
Cohesion: 0.17
Nodes (11): ArquivoMusica, Coral, LoopAB, Musica, Naipe, NAIPES, PapelMembro, Pasta (+3 more)

### Community 3 - "Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA"
Cohesion: 0.08
Nodes (9): createHandlerBoundToUrl(), getEndEntryFromIndex(), getFirstEntryByQueueName(), getLastEntryByQueueName(), getPrecacheKeyForUrl(), matchPrecache(), popRequest(), _removeRequest() (+1 more)

### Community 4 - "Telas"
Cohesion: 0.07
Nodes (16): DeleteSongPermanentlyUseCase, choirRepository, dropboxFileStorage, googleDriveFileStorage, linkSongsToPresentationUseCase, listRepertoireUseCase, noticeRepository, presentationRepository (+8 more)

### Community 5 - "Etapa 1 — Requisitos funcionais"
Cohesion: 0.19
Nodes (22): c(), cacheMatch(), cachePut(), _ensureResponseSafeToCache(), fetch(), fetchAndCachePut(), findMatchingRoute(), getCacheKey() (+14 more)

### Community 6 - "Métricas, riscos e questões em aberto"
Cohesion: 0.06
Nodes (33): dependencies, iron-session, lucide-react, mongodb, next, pdfjs-dist, react, react-dom (+25 more)

### Community 7 - "choir.constants.ts"
Cohesion: 0.05
Nodes (69): createSongPdfFile(), ImportFolderInput, UploadedPdfRef, UploadFileInput, deleteSongPermanentlyUseCase, importFolderUseCase, loadHomeUseCase, savePresentationUseCase (+61 more)

### Community 8 - "ADDED Requirements"
Cohesion: 0.10
Nodes (15): UploadStorageFileUseCase, createFolderController, createFolderUseCasesByProvider, downloadUseCasesByProvider, dropboxGateway, googleDriveGateway, listProvidersUseCase, listUseCasesByProvider (+7 more)

### Community 9 - "ADDED Requirements"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 10 - "idbPut"
Cohesion: 0.18
Nodes (11): Arquitetura e stack, Escopo por etapas, Etapa 3 — Requisitos funcionais (login por convite), Etapa 4 — Requisitos funcionais (Modo desafio), Fora de escopo, Formato do pacote de treino, Modelo de dados, PRD — Kit de Ensaio do Coral (+3 more)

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
Cohesion: 0.24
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
Cohesion: 0.15
Nodes (15): fredoka, inter, metadata, viewport, DICTIONARIES, I18nContext, I18nContextValue, I18nProvider() (+7 more)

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
Cohesion: 0.15
Nodes (18): CreateFolderResult, extractUniqueFolders(), StorageFolderEntry, trimSlashes(), useStorageFolders(), classifySongBadge(), useI18n(), RepertoireFilters() (+10 more)

### Community 41 - "getDb"
Cohesion: 0.18
Nodes (13): addEntry(), b(), get(), getAllEntriesByQueueName(), getDb(), getEntryCountByQueueName(), getFirstEntryId(), _getId() (+5 more)

### Community 42 - "IStorageGateway"
Cohesion: 0.11
Nodes (8): CreateStorageFolderUseCase, DownloadStorageFileUseCase, ListStorageFilesUseCase, StorageProviderId, IStorageGateway, StorageCreateFolderController, StorageDownloadController, StorageListController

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
Cohesion: 0.11
Nodes (22): choirRepository, GET(), POST(), GET(), GOOGLE_DRIVE_SCOPES, DELETE(), driveConnectionRepository, GET() (+14 more)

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
Cohesion: 0.19
Nodes (9): Badge(), BadgeProps, VARIANT_CLASSES, Card(), CardProps, EmptyState(), EmptyStateProps, PresentationCard() (+1 more)

### Community 102 - "IndexedDbFileStorage"
Cohesion: 0.33
Nodes (5): 0. Branch, 1. Sync & Use Case, 2. UI Alvorada Arcade (`/repertorio`) + i18n, 3. Infraestrutura Docker Compose & Fly.io, 4. Testes, Arquivamento & PR

### Community 104 - "Proposal — Ações e Sincronização na Tela de Repertório"
Cohesion: 0.50
Nodes (3): Proposal — Ações e Sincronização na Tela de Repertório, What Changes, Why

### Community 114 - "container.ts"
Cohesion: 0.23
Nodes (12): setActiveStorageProvider(), useStorageProviders(), fileStorage, ClientStorageProvider, resolveStorageSelection(), StorageSelectionState, StorageProviderSelector(), StorageProviderSelectorProps (+4 more)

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
Cohesion: 0.11
Nodes (11): LinkSongsToPresentationInput, LinkSongsToPresentationResult, LinkSongsToPresentationUseCase, ListRepertoireUseCase, Song, ISongRepository, HttpSongRepository, IndexedDbSongRepository (+3 more)

### Community 120 - "RepertoireScreen.tsx"
Cohesion: 0.27
Nodes (7): OfflineBanner(), useOnlineStatus(), PinModal(), PinModalProps, LOCALE_OPTIONS, resolveActiveTab(), TopNav()

### Community 122 - "choir.ts"
Cohesion: 0.26
Nodes (9): computeSongStatus(), formatFileSize(), SongStatus, HomeChoristerSection(), buildSongChips(), formatTodayDate(), HomeConductorSection(), ChoristerProfile (+1 more)

### Community 123 - "save-song.usecase.ts"
Cohesion: 0.22
Nodes (6): SaveSongUseCase, PresentationStatus, SavePresentationDto, SaveSongDto, FileLimitError, ValidationError

### Community 124 - "choir.constants.ts"
Cohesion: 0.21
Nodes (7): doesPdfMatchSong(), ImportFolderResult, ImportFolderUseCase, normalizeName(), stripPdfExtension(), UploadFileUseCase, validateFileUpload()

### Community 125 - "google-drive-api.gateway.ts"
Cohesion: 0.34
Nodes (7): StorageFileEntry, StorageProvider, UploadStorageFileInput, UploadStorageFileResult, DropboxListFolderResponse, GoogleDriveFileItem, GoogleDriveListResponse

### Community 126 - "sync-repertoire-from-storage.usecase.ts"
Cohesion: 0.20
Nodes (19): PresentationDetailPage(), normalizePresStatus(), PresentationsContent(), PresFilter, SongDetailContent(), NewSongContent(), LibraryContent(), DriveBrowserInner() (+11 more)

### Community 127 - "Presentation"
Cohesion: 0.18
Nodes (6): SavePresentationUseCase, Presentation, IPresentationRepository, HttpPresentationRepository, IndexedDbPresentationRepository, RepertoireFiltersProps

### Community 128 - "container.ts"
Cohesion: 0.10
Nodes (24): StorageItem, ImportHistoryContent(), ImportReviewContent(), ImportProgressContent(), broadcastRole(), setConductorAuthenticated(), PresentationSongRef, FolderImportEntry (+16 more)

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
Cohesion: 0.12
Nodes (24): POST(), GET(), POST(), makeAuthedRequest(), {
  mockUpload,
  mockCreateFolder,
  mockGetDecryptedRefreshToken,
  mockCreateJob,
  mockUpdateJobProgress,
  mockListByChoirWithOptions,
  mockCreateSong,
  mockSaveSong,
  mockFindSongById,
}, makeAuthedRequest(), {
  mockDeleteStorage,
  mockFindByIds,
  mockListExpiredTrash,
  mockDeletePermanently,
}, buildRegenteSessionOptions() (+16 more)

### Community 133 - "Proposal — Menu Consistente, Configurações Globais de Storage e Abas em Gerenciar"
Cohesion: 0.50
Nodes (3): Proposal — Menu Consistente, Configurações Globais de Storage e Abas em Gerenciar, What Changes, Why

### Community 136 - "opus-wasm.encoder.ts"
Cohesion: 0.12
Nodes (28): handleOpusWorkerMessage(), OpusWorkerRequest, OpusWorkerResponse, buildOggPage(), buildOpusHead(), buildOpusTags(), computeOggCrc32(), concatUint8Arrays() (+20 more)

### Community 137 - "mongodb-repositories.spec.ts"
Cohesion: 0.13
Nodes (20): DomainError, ChoirDocument, DEFAULT_CHOIR_VOICES, SongAssetRefDoc, ensureMongoIndexes(), getMongoClient(), getMongoCollection(), getMongoDb() (+12 more)

### Community 138 - "route.ts"
Cohesion: 0.16
Nodes (17): defaultMimeType(), downloadDriveFile(), driveConnectionRepo, DriveFileInput, getGoogleAccessToken(), ImportGoogleDriveRequestBody, importJobRepo, inferAudioLabel() (+9 more)

### Community 139 - "MongoSongRepository"
Cohesion: 0.14
Nodes (9): GET(), POST(), songRepository, collectStorageKeys(), POST(), songRepository, SongStatus, MongoSongRepository (+1 more)

### Community 140 - "mongodb-drive-connection.repository.ts"
Cohesion: 0.22
Nodes (11): driveConnectionRepository, GET(), GoogleTokenResponse, GoogleUserInfoResponse, redirectToSettings(), DriveConnection, decryptRefreshToken(), encryptRefreshToken() (+3 more)

### Community 141 - "Etapas de Implementação (Ordem Reordenada)"
Cohesion: 0.11
Nodes (17): Arquivos Afetados e Novos em `apps/web/src/` e `crates/`, Arquivos alterados, Cenários cobertos, Decisões de Arquitetura Fechadas (Itens 1 a 8), Estados de um áudio/PDF no aparelho, Etapa 0 — Provas Técnicas (antes de codar features), Etapa 1 — Autenticação do Regente (`iron-session` + PIN), Etapa 2 — MongoDB (Docker em Dev / Atlas em Prod) + `StorageProvider` Fake + Lixeira Cron (+9 more)

### Community 142 - "HttpNoticeRepository"
Cohesion: 0.20
Nodes (4): HttpNoticeRepository, INoticeRepository, LocalNoticeCache, Notice

### Community 143 - "page.tsx"
Cohesion: 0.23
Nodes (9): LibraryFilter, NoticesPage(), CollectionEmptyState(), ListErrorState(), ListSkeleton(), SearchEmptyState(), fetchNotices(), saveNoticeApi() (+1 more)

### Community 144 - "route.ts"
Cohesion: 0.27
Nodes (5): GET(), POST(), presentationRepository, MongoPresentationRepository, toPresentation()

### Community 146 - "Notice"
Cohesion: 0.36
Nodes (4): POST(), Notice, MongoNoticeRepository, toNotice()

### Community 147 - "⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO"
Cohesion: 0.20
Nodes (10): Comandos, Convenções, Delegation Rule (For Parent Agent), Fluxo de especificação, Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA, Propósito, ⛔ REGRA ABSOLUTA DE TRIAGEM E DESENVOLVIMENTO, Regras de operação (+2 more)

### Community 148 - "page.tsx"
Cohesion: 0.31
Nodes (7): WelcomePage(), ChoirVoice, ScreenHeader(), fetchChoir(), getChoristerProfile(), saveChoristerProfile(), softDeleteSongApi()

### Community 150 - "tasks.md"
Cohesion: 0.20
Nodes (9): 0. Branch, 1. Etapa 0 — Prova Técnica (CORS, Range, Opus e libopus WASM), 2. Etapa 1 — PIN do Regente (`iron-session` + `rateLimits`), 3. Etapa 2 — MongoDB + Repositórios + Cache Offline + `StorageProvider` Fake, 4. Etapa 3 — Telas de Cadastro e Nova Identidade Visual (`R1–R17`, `C1–C5`), 5. Etapa 4 — Importação pelo Google Drive (`R8–R12`), 6. Etapa 5 — Conversão para Opus (Rust/WASM em Web Worker), 7. Etapa 6 — Lixeira (`R15`) e Limpeza Final (+1 more)

### Community 151 - "Casos de Uso — Kit de Ensaio v3 (Etapa 1 Completa)"
Cohesion: 0.20
Nodes (9): Casos de Uso — Kit de Ensaio v3 (Etapa 1 Completa), UC01 — Entrar e sair do modo Regente com PIN (`R16`, `R17`), UC02 — Primeiro acesso e painel do Coralista (`C1–C5`), UC03 — Configurar naipes, nomes e storage (`/configuracoes` · `R14`), UC04 — Cadastro individual e Biblioteca (`R5`, `R6`, `R7`), UC05 — Importação do Computador e Google Drive com Revisão (`R8–R12`), UC06 — Conversão Opus em Rust WebAssembly (Web Worker), UC07 — Montar e publicar Apresentações e Recados (`R2`, `R3`, `R4`, `R4b`, `R13`) (+1 more)

### Community 152 - "concept.md"
Cohesion: 0.22
Nodes (8): Arquitetura Macro, Fora de Escopo, Funcionalidades por Área, Jornadas de Usuário, Mapa Funcional, Riscos Iniciais, Viabilidade, Visão

### Community 153 - "Requirement: Persistência server-side no MongoDB Atlas"
Cohesion: 0.22
Nodes (8): ADDED Requirements, Requirement: Persistência server-side no MongoDB Atlas, Scenario: Bloqueio de título duplicado e limites de arquivo/recado, Scenario: Conexão global e índices, Scenario: Leitura pública para coralistas sem rascunhos nem lixeira, Scenario: Lixeira sem TTL automático e limpeza oportunista/manual, Scenario: Naipes cadastráveis em choirs e vínculo em songs.assets, Scenario: Testes unitários e E2E isolados do Atlas

### Community 154 - "lib.rs"
Cohesion: 0.36
Nodes (4): c_void, opus_wasm_encode(), opus_wasm_encoder_create(), opus_wasm_encoder_destroy()

### Community 155 - "Telas"
Cohesion: 0.25
Nodes (8): Tela 0 — Primeiro acesso, Tela 1 — Repertório, Tela 2 — Estudo da música, Tela 3 — Painel do regente, Tela 4 — Membros do coral (etapa 3), Tela 5 — Treino de afinação (etapa 2), Tela 6 — Repertório em trilha (etapa 4), Telas

### Community 156 - "collect_c_files"
Cohesion: 0.38
Nodes (5): collect_c_files(), main(), Path, PathBuf, Vec

### Community 157 - "Kit de Ensaio do Coral — Casos de uso para testes E2E (Etapa 1)"
Cohesion: 0.29
Nodes (6): 0. Preparação do ambiente de teste, 13. Verificações Técnicas do Arquivo no Aparelho (Etapa 0 / Estudo — `OFF-01`..`OFF-10`), 1. Acesso do regente (`REGENTE_PIN`, sessão `iron-session`), 2–12. Suítes Funcionais e Jornadas, Kit de Ensaio do Coral — Casos de uso para testes E2E (Etapa 1), Massa de dados padrão ("seed")

### Community 158 - "proposal.md"
Cohesion: 0.29
Nodes (6): Capabilities, Impact, Modified Capabilities, New Capabilities, What Changes, Why

### Community 159 - "Requirement: Autenticação do Regente por PIN via iron-session"
Cohesion: 0.29
Nodes (6): ADDED Requirements, Requirement: Autenticação do Regente por PIN via iron-session, Scenario: Consulta e encerramento de sessão, Scenario: Login válido do regente, Scenario: PIN inválido e bloqueio por IP no MongoDB, Scenario: Proteção server-side de rotas de escrita

### Community 161 - "Etapa 1 — Requisitos funcionais"
Cohesion: 0.40
Nodes (5): Acesso, Estudo da música, Etapa 1 — Requisitos funcionais, Painel do regente, Repertório

### Community 162 - "design.md"
Cohesion: 0.40
Nodes (4): Context, Decisions, Goals / Non-Goals, Risks / Trade-offs

### Community 163 - "Requirement: Naipes cadastráveis e perfil do coral em Configurações"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Naipes cadastráveis e perfil do coral em Configurações, Scenario: CRUD de naipes e proteção contra exclusão com arquivos, Scenario: Saudação dinâmica com nome do regente e do coralista

### Community 164 - "Requirement: Importação com revisão e conversão Opus via Rust WebAssembly"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Importação com revisão e conversão Opus via Rust WebAssembly, Scenario: Cópia do original e conversão assíncrona para Opus, Scenario: Reconhecimento por naipes cadastrados e revisão

### Community 165 - "Requirement: Navegação e Telas da Etapa 1 com nova identidade visual"
Cohesion: 0.40
Nodes (4): ADDED Requirements, Requirement: Navegação e Telas da Etapa 1 com nova identidade visual, Scenario: Estados padrão de toda tela de lista, Scenario: Menu superior e troca de modo por papel

### Community 166 - "Requirement: Integração Google Drive via StorageProvider sem Playground"
Cohesion: 0.40
Nodes (4): MODIFIED Requirements, Requirement: Integração Google Drive via StorageProvider sem Playground, Scenario: Renovação de access_token em memória, Scenario: Troca de provedor via StorageProvider

### Community 167 - "UX Design — Kit de Ensaio v3 (Etapa 1 Completa)"
Cohesion: 0.40
Nodes (4): Estados Obrigatórios e Acessibilidade, Inventário de Telas da Etapa 1, Navegação Global, UX Design — Kit de Ensaio v3 (Etapa 1 Completa)

### Community 169 - "Métricas, riscos e questões em aberto"
Cohesion: 0.50
Nodes (4): Métricas de sucesso, Métricas, riscos e questões em aberto, Questões em aberto, Riscos

### Community 170 - "MODIFIED Requirements"
Cohesion: 0.50
Nodes (3): MODIFIED Requirements, Requirement: Manutenção do Dropbox como opção configurável, Scenario: Provedor Dropbox preservado sem bloquear fluxo principal

### Community 173 - "Etapa 2 — Requisitos funcionais"
Cohesion: 0.67
Nodes (3): App montador de treino (desktop), Etapa 2 — Requisitos funcionais, Tela Treinar (PWA)

## Knowledge Gaps
- **516 isolated node(s):** `withSerwist`, `nextConfig`, `name`, `version`, `private` (+511 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **36 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Song` connect `Song` to `PRD — Kit de Ensaio do Coral`, `container.ts`, `Telas`, `choir.constants.ts`, `useI18n`, `mongodb-repositories.spec.ts`, `route.ts`, `MongoSongRepository`, `page.tsx`, `layout.tsx`, `container.ts`, `page.tsx`, `choir.ts`, `save-song.usecase.ts`, `choir.constants.ts`, `sync-repertoire-from-storage.usecase.ts`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Why does `Presentation` connect `Presentation` to `PRD — Kit de Ensaio do Coral`, `container.ts`, `ux-design.md`, `Telas`, `choir.constants.ts`, `useI18n`, `mongodb-repositories.spec.ts`, `page.tsx`, `route.ts`, `layout.tsx`, `page.tsx`, `Song`, `choir.ts`, `save-song.usecase.ts`, `choir.constants.ts`, `sync-repertoire-from-storage.usecase.ts`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Why does `useI18n()` connect `useI18n` to `container.ts`, `scripts`, `ux-design.md`, `Telas`, `choir.constants.ts`, `page.tsx`, `container.ts`, `page.tsx`, `RepertoireScreen.tsx`, `choir.ts`, `sync-repertoire-from-storage.usecase.ts`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **What connects `NOTE: This file should not be edited`, `withSerwist`, `nextConfig` to the rest of the system?**
  _518 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PRD — Kit de Ensaio do Coral` be split into smaller, more focused modules?**
  _Cohesion score 0.12435897435897436 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` be split into smaller, more focused modules?**
  _Cohesion score 0.08045977011494253 - nodes in this community are weakly interconnected._
- **Should `Telas` be split into smaller, more focused modules?**
  _Cohesion score 0.06826241134751773 - nodes in this community are weakly interconnected._