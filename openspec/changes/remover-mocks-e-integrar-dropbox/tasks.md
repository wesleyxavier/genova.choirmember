## 0. Branch
- [ ] Create worktree `worktrees/feature/remover-mocks-e-integrar-dropbox` from `develop`

## 1. Remoção de Mocks & Configurador de Storage
- [ ] Remover `indexeddb-seed.ts` e chamadas `ensureIndexedDbSeeded()`
- [ ] Implementar `GET /api/storage/providers` e regra na UI (`0` bloqueia, `1` automático, `2+` seletor)

## 2. BFF Clean Architecture + Dropbox API (`src/server/`)
- [ ] Criar `src/server/` (`domain/`, `application/use-cases/storage/`, `infrastructure/storage/`, `presentation/controllers/storage/` puros e `di/`)
- [ ] Criar Route Handlers mínimos em `app/api/storage/providers`, `/dropbox/upload`, `/list`, `/download` delegando aos controllers puros
- [ ] Implementar `DropboxArquivoStorage` no client e atualizar `.env.example` com `DROPBOX_*`

## 3. Web Worker + Rust WASM (`worker/`)
- [ ] Criar crate Rust WASM em `worker/` para padronização de áudio
- [ ] Implementar Web Worker de download em background gravando no `IndexedDB`/`Cache API`

## 4. Testes & Archive
- [ ] Testes unitários Vitest (configurador, `DropboxArquivoStorage`, domínio)
- [ ] `npm run build` + `openspec archive remover-mocks-e-integrar-dropbox` + PR para `develop`
