# Graph Report - genova.cheapskate.app.one  (2026-12-08)

## Corpus Check
- 10 files · ~10,660 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 121 nodes · 118 edges · 11 communities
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
- AGENTS.md
- ADDED Requirements
- ADDED Requirements
- Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)

## God Nodes (most connected - your core abstractions)
1. `PRD — Kit de Ensaio do Coral` - 14 edges
2. `Kit de Ensaio do Coral — IPB` - 10 edges
3. `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` - 8 edges
4. `Telas` - 8 edges
5. `Etapa 1 — Requisitos funcionais` - 5 edges
6. `Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)` - 5 edges
7. `Métricas, riscos e questões em aberto` - 4 edges
8. `ADDED Requirements` - 4 edges
9. `ADDED Requirements` - 4 edges
10. `ADDED Requirements` - 4 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Communities (11 total, 0 thin omitted)

### Community 0 - "PRD — Kit de Ensaio do Coral"
Cohesion: 0.11
Nodes (18): App montador de treino (desktop), Arquitetura e stack, Escopo por etapas, Etapa 2 — Requisitos funcionais, Etapa 3 — Requisitos funcionais (login por convite), Etapa 4 — Requisitos funcionais (Modo desafio), Fora de escopo, Formato do pacote de treino (+10 more)

### Community 1 - "design-system.md"
Cohesion: 0.12
Nodes (14): Changelog, Colors, Components, Elevation & Depth, Layout & Spacing, Motion & Micro-interaction, Overview, Regras de uso das cores (+6 more)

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

## Knowledge Gaps
- **79 isolated node(s):** `Propósito`, `Stack`, `Comandos`, `Regras de operação`, `Fluxo de especificação` (+74 more)
  These have ≤1 connection - possible missing edges or undocumented components.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PRD — Kit de Ensaio do Coral` connect `PRD — Kit de Ensaio do Coral` to `design-system.md`, `Telas`, `Etapa 1 — Requisitos funcionais`?**
  _High betweenness centrality (0.273) - this node is a cross-community bridge._
- **Why does `Kit de Ensaio do Coral — IPB` connect `Kit de Ensaio do Coral — IPB` to `design-system.md`?**
  _High betweenness centrality (0.107) - this node is a cross-community bridge._
- **Why does `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` connect `Kit de Ensaio do Coral — IPB — Instruções para Agentes de IA` to `design-system.md`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **What connects `Propósito`, `Stack`, `Comandos` to the rest of the system?**
  _79 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PRD — Kit de Ensaio do Coral` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `design-system.md` be split into smaller, more focused modules?**
  _Cohesion score 0.11695906432748537 - nodes in this community are weakly interconnected._
- **Should `Métricas, riscos e questões em aberto` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._