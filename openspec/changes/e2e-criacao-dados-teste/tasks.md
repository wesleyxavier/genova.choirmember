## 0. Branch
- [ ] Create worktree `worktrees/feature/e2e-criacao-dados-teste` from `develop`

## 1. Suite E2E Playwright (`apps/web/e2e/etapa1.spec.ts`)
- [ ] Atualizar `e2e/etapa1.spec.ts` para criar apresentações e músicas via UI `/gerenciar` (sem depender de seed estático) com stub de `/api/storage/*`
- [ ] Validar `/`, `/repertorio` (busca sem acento, link Drive), i18n (`PT | EN | ES`), exclusão permanente e capturar screenshots desktop/mobile
- [ ] Executar `npm test`, `npm run build` e `npm run test:e2e` confirmando 100% verde

## 2. Archive & PR
- [ ] `openspec archive e2e-criacao-dados-teste` + `graphify update .` + commit + push + PR para `develop`
