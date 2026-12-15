# Design — Remover Mocks Estáticos e Integrar Dropbox API (BFF Clean Architecture)

- **Remoção de mocks:** remover `apps/web/src/infrastructure/db/indexeddb-seed.ts` e chamadas `ensureIndexedDbSeeded()`.
- **BFF Clean Architecture em `apps/web/src/server/` (espelhado em `genovalv.app.admin`):**
  - `server/domain/`: `dtos/`, `errors/`, `interfaces/` (`IStorageProvider`, `IDropboxGateway`).
  - `server/application/use-cases/storage/`: `list-storage-providers.usecase.ts`, `upload-dropbox-file.usecase.ts`, `list-dropbox-files.usecase.ts`, `download-dropbox-file.usecase.ts`.
  - `server/infrastructure/`: `config/env.ts`, `storage/dropbox-api.gateway.ts`.
  - `server/presentation/controllers/storage/`: controllers puros (recebem DTO/request agnóstico e retornam `{ status, body }`, sem acoplar em `NextRequest`/`NextResponse`).
  - `server/di/`: `server-container.ts`, `server-controllers.ts`.
  - `app/api/storage/**`: adapters mínimos do Next.js chamando os controllers puros de `server/presentation/controllers/`.
- **Client `IArquivoStorage`:** `DropboxArquivoStorage` chamando `/api/storage/dropbox/*`.
- **Rust WASM (`worker/`):** crate Rust compilado para `wasm32-unknown-unknown` / `wasm-pack`, carregado por Web Worker para padronização de áudio no browser e gravação no `IndexedDB`/`Cache API`.
