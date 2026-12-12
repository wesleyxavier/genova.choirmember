# Tasks: Regente — Completar Gerenciar e Membros

## 0. Branch
- Worktree: `worktrees/regente-gerenciar-e-membros`
- Branch: `feature/regente-gerenciar-e-membros` (base: `development_provisorio`)

## 1. Domínio & TDD Unitário
- [ ] 1.1 Criar `membro.ts` e `regente.service.ts` + `regente.service.spec.ts` (cota 300 MB, dias restantes na lixeira 30d, parser de e-mails de convite, proteção do último regente).
- [ ] 1.2 Atualizar `coral.ts` (`excluidaEm` em `Musica`), `indexeddb-client.ts` (store `membros` se necessário ou localStorage/IndexedDB) e `indexeddb-musica.repository.ts` (mover para lixeira, restaurar, excluir definitivo, listar lixeira).
- [ ] 1.3 Criar `IMembroRepository`, implementação em `IndexedDB` e registrar no `container.ts`.

## 2. Telas & Navegação
- [ ] 2.1 Atualizar `TelaGerenciar.tsx` com barra de uso de espaço (300 MB), troca de código do coral e Lixeira (mover, restaurar, excluir definitivamente).
- [ ] 2.2 Criar `TelaMembros.tsx` e rota `src/app/membros/page.tsx`.
- [ ] 2.3 Habilitar acesso a `/membros` em `TelaInicio.tsx` e `TelaGerenciar.tsx`.

## 3. Verificação Unitária & E2E
- [ ] 3.1 Garantir 100% dos testes unitários (`npm --prefix apps/web test`).
- [ ] 3.2 Criar e executar testes E2E em `apps/web/e2e/regente-gerenciar-e-membros.spec.ts` cobrindo UC-07 e UC-08.
- [ ] 3.3 Build de produção sem erros.
