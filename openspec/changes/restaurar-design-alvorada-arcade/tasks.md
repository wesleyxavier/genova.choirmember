## 0. Branch
- [ ] Create worktree `worktrees/feature/restaurar-design-alvorada-arcade` from `develop`

## 1. Restaurar Design "Alvorada Arcade" em Componentes Atômicos (Inglês + i18n)
- [ ] Remover `<TopNav />` e `<main className="mx-auto max-w-5xl">` genéricos de `app/layout.tsx`
- [ ] Atualizar `TopNav.tsx`, `BottomNav.tsx`, `HomeScreen.tsx`, `RepertoireScreen.tsx`, `ManageScreen.tsx` (quebrando em subcomponentes atômicos `molecules/`/`organisms/`) com layout, cores, tipografia e classes exatas de `git show 4aeb326` + `docs/design/`
- [ ] Garantir 100% inglês nos identificadores, i18n (`pt-BR`, `en-US`, `es-ES`) e integração Dropbox/IndexedDB mantida

## 2. Testes & Verificação Visual
- [ ] Rodar `npm test`, `npm run build` e `npm run test:e2e` (com screenshots desktop e mobile) e confirmar 100% verde
