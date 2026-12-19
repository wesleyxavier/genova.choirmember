## 0. Branch
- [x] Create worktree `worktrees/feature/gerenciar-upload-drag-drop-e-pastas` from `develop`

## 1. Seletor de Pastas Existentes (Dropbox & Google Drive)
- [x] Criar hook `useStorageFolders` e molécula `StorageFolderPicker.tsx` listando pastas (`isFolder: true`) de `/api/storage/list?provider=...`
- [x] Integrar `StorageFolderPicker` no `ManagePresentationForm.tsx`

## 2. Drag & Drop + Upload Direto em `Nova Música`
- [x] Criar molécula `SongDropZone.tsx` com suporte a `onDrop` de múltiplos arquivos e classificação automática via `detectVoiceLabelFromPath`
- [x] Liberar PDF, faixas de áudio e `SongDropZone` já em `Nova Música` no `ManageSongForm.tsx`, criando a música automaticamente em `ManageScreen.tsx` no primeiro upload
- [x] Adicionar chaves i18n (`pt-BR`, `en-US`, `es-ES`)

## 3. Testes, Arquivamento & PR
- [x] Adicionar testes unitários (Vitest) e E2E (Playwright) cobrindo seletor de pastas, drag & drop e upload direto em `Nova Música`
- [x] Executar `npm test`, `npm run build` e `npm run test:e2e` e confirmar 100% verde
- [x] Atualizar `README.md`/`AGENTS.md`, arquivar via `openspec archive` antes do PR, commitar, push e abrir PR (somente após autorização explícita)
