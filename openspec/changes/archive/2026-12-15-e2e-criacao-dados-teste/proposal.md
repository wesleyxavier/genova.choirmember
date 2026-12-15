# Proposal — Suite E2E para Criação de Dados de Teste

## Why
Sem os mocks estáticos (`indexeddb-seed.ts`), a aplicação inicia vazia e os testes E2E precisam criar os dados de teste pelo fluxo real da UI.

## What Changes
1. Atualizar `apps/web/e2e/etapa1.spec.ts` para iniciar com banco limpo, simular provedor Dropbox ativo via `page.route('/api/storage/**')`, criar apresentações e músicas pela UI (`/gerenciar`), e validar `/`, `/repertorio` (busca sem acento, link Drive), i18n (`PT | EN | ES`) e exclusão permanente.
2. Gerar screenshots desktop e mobile após criação real dos dados.

## Out of Scope
- Alteração de regras de negócio do app (apenas testes E2E).
