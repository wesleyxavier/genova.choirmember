# Proposal — Padronização em Inglês, i18n (pt-BR/en-US/es-ES) e Componentes Atômicos

## Why
Antes de integrar o Dropbox/BFF (Spec 1) e criar a suite E2E (Spec 2), precisamos eliminar dívida técnica de nomenclatura mista (português/inglês), textos hardcoded sem i18n e componentes React monolíticos grandes.

## What Changes
1. **Código 100% em inglês:** renomear todas as entidades, interfaces, use-cases, repositórios, serviços, erros e componentes para inglês (`Presentation`, `Song`, `SongFile`, `Choir`, `LoadHomeUseCase`, `ListRepertoireUseCase`, etc.).
2. **i18n (`pt-BR`, `en-US`, `es-ES`):** criar `apps/web/src/i18n/` com dicionários completos para todas as telas, labels, validações e toasts, além de hook `useI18n()` e seletor de idioma.
3. **Componentização Atômica:** quebrar `TelaInicio`, `TelaRepertorio` e `TelaGerenciar` em `atoms/`, `molecules/` e `organisms/` pequenos e reutilizáveis.
4. **Regras Obrigatórias:** registrar no `README.md` e `AGENTS.md` a obrigatoriedade de código em inglês, i18n em 3 idiomas e componentes atômicos.

## Out of Scope
- Remoção de `indexeddb-seed.ts` e integração Dropbox (Spec 1).
- Suite E2E criando dados de teste (Spec 2).
