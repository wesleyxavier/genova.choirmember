# Graph Report - etapa-1-hub-repertorio  (2026-12-08)

## Corpus Check
- 40 files · ~22,298 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 383 nodes · 657 edges · 29 communities (23 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d50c482c`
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
- index.ts
- next.config.ts
- sw.ts
- PdfViewer.tsx
- next-env.d.ts
- postcss.config.mjs

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `getSupabaseClient()` - 14 edges
3. `PRD — Kit de Ensaio do Coral` - 14 edges
4. `constructor()` - 13 edges
5. `handle()` - 13 edges
6. `isE2EMockMode()` - 13 edges
7. `fetch()` - 12 edges
8. `cachePut()` - 12 edges
9. `getDb()` - 11 edges
10. `getMockDb()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `HomePage()` --calls--> `verificarAcessoCoralAtivo()`  [EXTRACTED]
  apps/web/src/app/page.tsx → apps/web/src/lib/repertorio-service.ts
- `Props` --references--> `Musica`  [EXTRACTED]
  apps/web/src/components/TelaEstudo.tsx → apps/web/src/types/coral.ts
- `MusicaPage()` --calls--> `carregarMusicaPorId()`  [EXTRACTED]
  apps/web/src/app/m/[id]/page.tsx → apps/web/src/lib/repertorio-service.ts
- `MusicaPage()` --calls--> `verificarAcessoCoralAtivo()`  [EXTRACTED]
  apps/web/src/app/m/[id]/page.tsx → apps/web/src/lib/repertorio-service.ts
- `TelaEstudo()` --calls--> `calcularProximoEstadoAB()`  [EXTRACTED]
  apps/web/src/components/TelaEstudo.tsx → apps/web/src/lib/domain.ts

## Import Cycles
- None detected.

## Communities (29 total, 6 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.06
Nodes (31): Acesso, App montador de treino (desktop), Arquitetura e stack, Escopo por etapas, Estudo da música, Etapa 1 — Requisitos funcionais, Etapa 2 — Requisitos funcionais, Etapa 3 — Requisitos funcionais (login por convite) (+23 more)

### Community 1 - "design-system.md"
Cohesion: 0.06
Nodes (33): Comandos, Convenções, Fluxo de especificação, Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA, Propósito, Regras de operação, Restrições, Stack (+25 more)

### Community 2 - "Kit de Ensaio do Coral — IPB"
Cohesion: 0.10
Nodes (54): MusicaPage(), HomePage(), Props, TelaEstudo(), VELOCIDADES, Props, TelaPrimeiroAcesso(), TelaRegente() (+46 more)

### Community 3 - "Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA"
Cohesion: 0.07
Nodes (13): createHandlerBoundToUrl(), deleteEntry(), getEndEntryFromIndex(), getFirstEntryByQueueName(), getLastEntryByQueueName(), getPrecacheKeyForUrl(), matchPrecache(), popEntry() (+5 more)

### Community 4 - "Telas"
Cohesion: 0.06
Nodes (31): dependencies, lucide-react, next, pdfjs-dist, react, react-dom, serwist, @serwist/next (+23 more)

### Community 5 - "Etapa 1 — Requisitos funcionais"
Cohesion: 0.19
Nodes (22): c(), cacheMatch(), cachePut(), _ensureResponseSafeToCache(), fetch(), fetchAndCachePut(), findMatchingRoute(), getCacheKey() (+14 more)

### Community 6 - "Métricas, riscos e questões em aberto"
Cohesion: 0.14
Nodes (13): 0. Branch, 1.1 Commit Group 1, 1. Backend Offline (Supabase + Docker), 2.1 Commit Group 2, 2. Scaffold PWA + Design System ("Alvorada Arcade"), 3.1 Commit Group 3, 3. Telas do Coralista (Tela 0, Tela 1, Tela 2), 4.1 Commit Group 4 (+5 more)

### Community 7 - "AGENTS.md"
Cohesion: 0.17
Nodes (11): ADDED Requirements, Requirement: Cache Offline e PWA (RNF02, RNF04), Requirement: Estudo Integrado com PDF e Áudio Fixo (RF08, RF09, RF10, RF11, RF12, RF13, RF14, RF15), Requirement: Organização e Busca do Repertório (RF05, RF06, RF07, RF38), Scenario: Abertura sem internet de música já baixada/aberta, Scenario: Busca sem acento entre pastas, Scenario: Fallback de naipe ausente e música sem PDF, Scenario: Loop A-B em três toques (+3 more)

### Community 8 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Acesso do Coralista por Link e Código (RF01, RF02, RNF07), Requirement: Login do Regente com Google (RF03), Requirement: Troca de Código do Coral e Invalidação de Sessões (RF04), Scenario: Código inválido e bloqueio após 5 tentativas, Scenario: Primeiro acesso com código válido, Scenario: Regente troca o código de acesso, Scenario: Usuário sem permissão de regente tenta acessar o painel (+1 more)

### Community 9 - "ADDED Requirements"
Cohesion: 0.20
Nodes (9): ADDED Requirements, Requirement: Cadastro, Substituição de Arquivos e Link Permanente (RF17, RF18, RF19, RNF08, RNF13), Requirement: Gestão de Pastas (RF16), Requirement: Lixeira com Retenção de 30 Dias (RF37), Scenario: Arquivar pasta, Scenario: Bloqueio por limite de espaço do coral, Scenario: Remover e restaurar música na Lixeira, Scenario: Substituir áudio sem quebrar link (+1 more)

### Community 10 - "Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)"
Cohesion: 0.33
Nodes (5): Impact, Out of Scope (Etapas Futuras), Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`), What Changes, Why

### Community 11 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 12 - "getDb"
Cohesion: 0.18
Nodes (13): addEntry(), b(), get(), getAllEntriesByQueueName(), getDb(), getEntryCountByQueueName(), getFirstEntryId(), _getId() (+5 more)

### Community 13 - "constructor"
Cohesion: 0.20
Nodes (12): addToPrecacheList(), constructor(), delete(), deleteCacheAndMetadata(), getIntegrityForPrecacheKey(), getUrlsToPrecacheKeys(), h(), handleActivate() (+4 more)

### Community 14 - "clone"
Cohesion: 0.28
Nodes (9): _addRequest(), _addSyncListener(), clone(), fromRequest(), pushRequest(), registerSync(), replayRequests(), toObject() (+1 more)

### Community 15 - "scripts"
Cohesion: 0.25
Nodes (7): name, private, scripts, build, dev, test, test:e2e

### Community 16 - "cachedResponseWillBeUsed"
Cohesion: 0.38
Nodes (7): cacheDidUpdate(), cachedResponseWillBeUsed(), expireEntries(), _getCacheExpiration(), _getDateHeaderTimestamp(), _isResponseDateFresh(), updateTimestamp()

### Community 17 - "layout.tsx"
Cohesion: 0.29
Nodes (5): capriola, metadata, ranchers, redditMono, viewport

### Community 18 - "_awaitComplete"
Cohesion: 0.40
Nodes (6): _awaitComplete(), destroy(), doneWaiting(), _getResponse(), handleAll(), runCallbacks()

## Knowledge Gaps
- **147 isolated node(s):** `withSerwist`, `nextConfig`, `name`, `version`, `private` (+142 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PRD — Kit de Ensaio do Coral` connect `PRD — Kit de Ensaio do Coral` to `design-system.md`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **What connects `NOTE: This file should not be edited`, `withSerwist`, `nextConfig` to the rest of the system?**
  _148 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PRD — Kit de Ensaio do Coral` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._
- **Should `design-system.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05547652916073969 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB` be split into smaller, more focused modules?**
  _Cohesion score 0.09606625258799172 - nodes in this community are weakly interconnected._
- **Should `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` be split into smaller, more focused modules?**
  _Cohesion score 0.0748663101604278 - nodes in this community are weakly interconnected._
- **Should `Telas` be split into smaller, more focused modules?**
  _Cohesion score 0.0625 - nodes in this community are weakly interconnected._