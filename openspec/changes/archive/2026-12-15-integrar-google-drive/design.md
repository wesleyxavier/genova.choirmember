# Design — Google Drive Storage Gateway (Clean Architecture + DIP)

- **Auth Service Account (sem SDK pesado ou via JWT RS256 nativo `node:crypto`):** gera JWT assinado com `GOOGLE_DRIVE_PRIVATE_KEY` (`scope: https://www.googleapis.com/auth/drive.file`), troca por `access_token` em `https://oauth2.googleapis.com/token` e chama Google Drive REST API v3 (`https://www.googleapis.com/drive/v3/files` e `https://www.googleapis.com/upload/drive/v3/files`).
- **Gateway & DI:** `src/server/infrastructure/storage/google-drive-api.gateway.ts` implementa `IStorageGateway` (`providerId: "google-drive"`, `providerName: "Google Drive"`).
- **Container:** `src/server/di/storage.container.ts` passa `[dropboxGateway, googleDriveGateway]` para `ListStorageProvidersUseCase` e roteia upload/list/download pelo `providerId`.
- **Frontend:** `src/infrastructure/storage/google-drive-file.storage.ts` implementa `IFileStorage` chamando `/api/storage/google-drive/upload` e `/api/storage/download?provider=google-drive`.
- **Pastas Humanas Flexíveis (`UploadFileUseCase` + `StorageFolderResolver`):**
  - Modo padrão (por música): `<Raiz>/<Título da Música>/<arquivo>` (pasta opcional no cadastro; reutiliza se já existir).
  - Modo apresentação (opcional): `<Raiz>/<Nome da Apresentação>/...` (suporta subpastas por música ou subpastas por naipe como `Soprano - ...`, `Tenor - ...`, `Baritono - ...`, `Playbacks`).
- **Reconhecimento de Naipe (`detectVoiceLabelFromPath`):** função pura de domínio que mapeia termos (`soprano`, `contralto`/`alto`, `tenor`, `baritono`/`baixo`/`bass`, `tutti`/`cd`/`completa`, `playback`/`instrumental`, `.pdf`) para os labels do app.
