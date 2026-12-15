# Proposal — Integrar Google Drive como Provedor de Storage

## Why
Atualmente `storage.container.ts` registra apenas `DropboxApiGateway`. O usuário precisa das duas opções (**Dropbox** e **Google Drive**) disponíveis imediatamente no configurador de storage.

## What Changes
1. Implementar `GoogleDriveApiGateway` (`IStorageGateway`) no servidor Next.js autenticando via **Service Account** (`GOOGLE_DRIVE_CLIENT_EMAIL`, `GOOGLE_DRIVE_PRIVATE_KEY`, `GOOGLE_DRIVE_FOLDER_ID`).
2. Registrar `GoogleDriveApiGateway` junto com `DropboxApiGateway` em `src/server/di/storage.container.ts`.
3. Adicionar Route Handler `/api/storage/google-drive/upload` e suporte no download/listagem por `providerId` (`dropbox` | `google-drive`).
4. Implementar `GoogleDriveFileStorage` no frontend e atualizar `StorageProviderSelector` / `ManageScreen` para usar o provedor selecionado pelo regente (0 ativos bloqueia, 1 ativo seleciona automático, 2 ativos exibe seletor).
5. Atualizar `apps/web/.env.example`, i18n (`pt-BR`, `en-US`, `es-ES`), testes Vitest e E2E Playwright.
