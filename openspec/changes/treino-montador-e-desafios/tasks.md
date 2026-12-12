# Tasks: Montador de Treino, Treino de Afinação e Desafios

## 0. Branch
- Worktree: `worktrees/treino-montador-e-desafios`
- Branch: `feature/treino-montador-e-desafios` (base: `development_provisorio`)

## 1. Domínio & TDD Unitário
- [ ] 1.1 Criar `treino.ts` e `treino.service.ts` + `treino.service.spec.ts` (conversões MIDI/Hz/Nota, cálculo de cents e status de afinação, validação de pacote sem sobreposição/sílabas vazias, comparação partitura oficial vs MP3, cálculo de XP).
- [ ] 1.2 Criar repositório local de `PacoteTreino` e `ProgressoDesafio` com seed publicado para a música inicial (`possuiTreino: true` em `indexeddb-seed.ts`).

## 2. Telas & Navegação
- [ ] 2.1 Criar `TelaMontador.tsx` e rota `src/app/montador/page.tsx` (UC-09).
- [ ] 2.2 Criar `TelaTreinar.tsx` e rotas `src/app/treinar/page.tsx` e `src/app/treinar/[id]/page.tsx` (UC-10).
- [ ] 2.3 Criar `TelaDesafios.tsx` e rota `src/app/desafios/page.tsx` (UC-11).
- [ ] 2.4 Habilitar `Treinar`, `Desafios` e atalho `Montar treino` em `TopNav.tsx`, `BottomNav.tsx`, `TelaInicio.tsx` e `TelaGerenciar.tsx`.

## 3. Verificação Unitária & E2E
- [ ] 3.1 Garantir 100% dos testes unitários (`npm --prefix apps/web test`).
- [ ] 3.2 Criar e executar testes E2E em `apps/web/e2e/treino-montador-desafios.spec.ts` cobrindo UC-09, UC-10 e UC-11.
- [ ] 3.3 Build de produção sem erros.
