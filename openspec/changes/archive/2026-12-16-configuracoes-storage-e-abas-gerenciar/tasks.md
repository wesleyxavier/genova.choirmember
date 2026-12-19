## 0. Branch
- [x] Create worktree `worktrees/feature/configuracoes-storage-e-abas-gerenciar` from `develop`

## 1. Menu Consistente & Configurações Globais (`/configuracoes`)
- [x] Padronizar `ScreenHeader.tsx`, `TopNav.tsx` e `BottomNav.tsx` mantendo o mesmo cabeçalho/menu em todas as telas e adicionando link `/configuracoes`
- [x] Criar `SettingsScreen.tsx` e rota `src/app/configuracoes/page.tsx` para escolher o provedor global (`Google Drive` ou `Dropbox`)

## 2. Abas Claras em `/gerenciar` + i18n
- [x] Separar `ManageScreen.tsx` em 3 abas (`Músicas`, `Importar Pasta`, `Apresentações / Temas`), removendo o seletor de provedor de dentro de `ManagePresentationForm.tsx`
- [x] Na aba `Apresentações / Temas`, exibir lista de músicas existentes para vincular (clique/drag & drop) e atalho para puxar nova música
- [x] Atualizar chaves i18n (`pt-BR`, `en-US`, `es-ES`)

## 3. Testes, Arquivamento & PR
- [x] Adicionar testes Vitest e E2E Playwright cobrindo menu consistente, `/configuracoes` e abas de `/gerenciar`
- [ ] Executar `npm test`, `npm run build` e `npm run test:e2e` e confirmar 100% verde
- [x] Atualizar `README.md`/`AGENTS.md`, arquivar via `openspec archive` antes do PR, commitar, push e abrir PR (somente após autorização explícita)
