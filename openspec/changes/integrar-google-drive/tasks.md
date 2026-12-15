## 0. Branch
- [x] Create worktree `worktrees/feature/integrar-google-drive` from `develop`

## 1. Backend BFF Google Drive (Service Account + Clean Architecture)
- [x] Implementar `GoogleDriveApiGateway` (`IStorageGateway`) em `src/server/infrastructure/storage/google-drive-api.gateway.ts` com JWT RS256 (`node:crypto`), criação/resolução de subpastas (`application/vnd.google-apps.folder`) e Drive API v3
- [x] Padronizar `UploadFileUseCase` e gateways (Dropbox e Google Drive) para suportar pasta direta por música (`<Raiz>/<Título da Música>`) ou pasta opcional de apresentação (`<Raiz>/<Nome da Apresentação>/...`), apontando para pastas existentes ou criando sob demanda
- [x] Criar helper de domínio `detectVoiceLabelFromPath` para reconhecer naipe/tipo (`Soprano`, `Contralto`, `Tenor`, `Baixo`/Barítono, `Completa`/Tutti, `Instrumental`/Playback, `PDF`) pelo nome do arquivo/subpasta
- [x] Registrar `GoogleDriveApiGateway` em `src/server/di/storage.container.ts` e adicionar Route Handler `src/app/api/storage/google-drive/upload/route.ts` + roteamento por `provider` em `list`/`download`
- [x] Atualizar `apps/web/.env.example` com `GOOGLE_DRIVE_CLIENT_EMAIL`, `GOOGLE_DRIVE_PRIVATE_KEY` e `GOOGLE_DRIVE_FOLDER_ID`

## 2. Frontend & i18n
- [x] Implementar `GoogleDriveFileStorage` (`IFileStorage`) e integrar escolha de provedor (`dropbox` | `google-drive`) no `ManageScreen` / `StorageProviderSelector`
- [x] Garantir 100% inglês nos identificadores e chaves i18n (`pt-BR`, `en-US`, `es-ES`)

## 3. Testes, Documentação & PR
- [x] Adicionar testes unitários (Vitest) para `GoogleDriveApiGateway` e `GoogleDriveFileStorage` e testes E2E (Playwright) cobrindo seleção entre Dropbox e Google Drive (>= 80% dos casos de uso)
- [x] Executar `npm test`, `npm run build` e `npm run test:e2e` e confirmar 100% verde
- [ ] Atualizar `README.md`, `AGENTS.md` e `MemoryGraph`, fazer fetch/merge de `origin/develop` e abrir PR (somente após autorização explícita)
