# Graph Report - genova.cheapskate.app.one  (2026-12-08)

## Corpus Check
- 4 files · ~8,071 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 65 nodes · 66 edges · 8 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- PRD — Kit de Ensaio do Coral
- design-system.md
- Kit de Ensaio do Coral — IPB
- Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA
- Telas
- Etapa 1 — Requisitos funcionais
- Métricas, riscos e questões em aberto

## God Nodes (most connected - your core abstractions)
1. `PRD — Kit de Ensaio do Coral` - 14 edges
2. `Kit de Ensaio do Coral — IPB` - 10 edges
3. `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` - 8 edges
4. `Telas` - 8 edges
5. `Etapa 1 — Requisitos funcionais` - 5 edges
6. `Métricas, riscos e questões em aberto` - 4 edges
7. `Etapa 2 — Requisitos funcionais` - 3 edges
8. `Como rodar localmente` - 2 edges
9. `Arquitetura e stack` - 2 edges
10. `Colors` - 2 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Communities (8 total, 0 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.14
Nodes (14): App montador de treino (desktop), Arquitetura e stack, Escopo por etapas, Etapa 2 — Requisitos funcionais, Etapa 3 — Requisitos funcionais (login por convite), Etapa 4 — Requisitos funcionais (Modo desafio), Fora de escopo, Formato do pacote de treino (+6 more)

### Community 1 - "design-system.md"
Cohesion: 0.17
Nodes (11): Changelog, Colors, Components, Elevation & Depth, Layout & Spacing, Motion & Micro-interaction, Overview, Regras de uso das cores (+3 more)

### Community 2 - "Kit de Ensaio do Coral — IPB"
Cohesion: 0.18
Nodes (11): Como rodar localmente, Convenções, Estrutura do repositório, Identidade visual, Kit de Ensaio do Coral — IPB, O que o app faz, Pacote de treino (etapa 2), Pré-requisitos (+3 more)

### Community 3 - "Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA"
Cohesion: 0.25
Nodes (8): Comandos, Convenções, Fluxo de especificação, Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA, Propósito, Regras de operação, Restrições, Stack

### Community 4 - "Telas"
Cohesion: 0.25
Nodes (8): Tela 0 — Primeiro acesso, Tela 1 — Repertório, Tela 2 — Estudo da música, Tela 3 — Painel do regente, Tela 4 — Membros do coral (etapa 3), Tela 5 — Treino de afinação (etapa 2), Tela 6 — Repertório em trilha (etapa 4), Telas

### Community 5 - "Etapa 1 — Requisitos funcionais"
Cohesion: 0.40
Nodes (5): Acesso, Estudo da música, Etapa 1 — Requisitos funcionais, Painel do regente, Repertório

### Community 6 - "Métricas, riscos e questões em aberto"
Cohesion: 0.50
Nodes (4): Métricas de sucesso, Métricas, riscos e questões em aberto, Questões em aberto, Riscos

## Knowledge Gaps
- **51 isolated node(s):** `Propósito`, `Stack`, `Comandos`, `Regras de operação`, `Fluxo de especificação` (+46 more)
  These have ≤1 connection - possible missing edges or undocumented components.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PRD — Kit de Ensaio do Coral` connect `PRD — Kit de Ensaio do Coral` to `Telas`, `Etapa 1 — Requisitos funcionais`, `Métricas, riscos e questões em aberto`, `AGENTS.md`?**
  _High betweenness centrality (0.698) - this node is a cross-community bridge._
- **Why does `Kit de Ensaio do Coral — IPB` connect `Kit de Ensaio do Coral — IPB` to `AGENTS.md`?**
  _High betweenness centrality (0.290) - this node is a cross-community bridge._
- **Why does `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` connect `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` to `AGENTS.md`?**
  _High betweenness centrality (0.208) - this node is a cross-community bridge._
- **What connects `Propósito`, `Stack`, `Comandos` to the rest of the system?**
  _51 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PRD — Kit de Ensaio do Coral` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._