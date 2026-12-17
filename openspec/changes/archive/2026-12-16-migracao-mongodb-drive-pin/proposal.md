## Why

O app precisa evoluir do protótipo local em IndexedDB/Supabase/Alvorada Arcade para toda a **Etapa 1 do PRD v3 (Revisão 3)**: backend em MongoDB Atlas, autenticação do regente por PIN (`iron-session`), storage principal no Google Drive (com Dropbox mantido como opção atrás de `StorageProvider`), naipes cadastráveis, importação com revisão, conversão de áudio para Opus via Rust WebAssembly, Lixeira oportunista/manual e nova identidade visual (telas `R1–R17` e `C1–C5`).

## What Changes

- **Etapa 0 (Prova técnica):** Validar CORS/Range no Drive + compilação `libopus` → WASM + reprodução Opus em desktop/Android/iPhone.
- **Autenticação do Regente:** `apps/web/src/lib/auth/regente.ts` com `iron-session` (`SESSION_SECRET`, cookie `httpOnly` 7 dias), `crypto.timingSafeEqual` contra `REGENTE_PIN`, `rateLimits` TTL no MongoDB (5 erros = 1 min) e `requireConductorSession()`.
- **MongoDB Atlas + Cache Offline:** `MongoClient` global (`MONGODB_URI`), coleções `choirs`, `songs` (assets `original` + `opus`), `presentations`, `notices`, `importJobs`, `driveConnections`, `rateLimits`, Route Handlers REST e repositórios HTTP+IndexedDB.
- **Configurações e Naipes Cadastráveis:** Coleção `choirs` com `regenteName`, `name`, `voices` (`S, C, T, B` iniciais, editáveis/reordenáveis/desativáveis), `GET/POST /api/choir`, vinculação `voiceId` em `songs.assets`.
- **Telas e Nova Identidade Visual:** Implementar menu superior 64 px, menu do avatar (`R17`), `R1–R16`, `C1–C5` e estados de lista/offline adotando a nova proposta visual HTML no lugar do "Alvorada Arcade".
- **Importação e Opus WASM:** OAuth Google Drive (sem Playground), navegação (`drive.readonly`), revisão (`R10`), cópia dos originais para `"Kit de Ensaio"` (`drive.file`), e Web Worker Rust WASM para converter áudios para Opus (64 kbps mono naipes, 96 kbps estéreo Playback/Completa).
- **Lixeira e Limpeza:** `POST /api/trash/purge` oportunista/manual (apaga Drive e depois MongoDB), remoção de R2/AWS SDK e atualização de `.env.example`.

## Capabilities

### New Capabilities
- `regente-pin-auth`: Autenticação por PIN com `iron-session`, rate limit no MongoDB (`rateLimits` TTL) e proteção server-side de mutações.
- `mongodb-persistence`: Persistência no MongoDB Atlas (`choirs`, `songs`, `presentations`, `notices`, `importJobs`, `driveConnections`), cache IndexedDB e lixeira oportunista/manual (`/api/trash/purge`).
- `choir-voices-config`: Cadastro dinâmico de naipes (`choirs.voices`), aliases de reconhecimento e perfil do regente/coral.
- `stage1-screens-and-nav`: Navegação superior 64 px, menu do avatar e todas as telas `R1–R17` e `C1–C5` na nova identidade visual.
- `drive-import-and-opus-wasm`: Importação de computador/Google Drive com revisão (`R8–R12`) e conversão para Opus em Web Worker Rust WASM.

### Modified Capabilities
- `storage-google-drive`: OAuth sem Playground (`drive.readonly` + `drive.file`), pasta `"Kit de Ensaio"`, leitura pública por link e fake em disco para dev/E2E.
- `storage-dropbox`: Mantido atrás de `IStorageGateway` como opção selecionável em Configurações.

## Impact

- `apps/web/src/lib/auth/regente.ts`, `apps/web/src/app/api/**`
- `apps/web/src/server/infrastructure/db/**`, `apps/web/src/server/infrastructure/storage/**`
- `apps/web/src/domain/**`, `apps/web/src/application/**`, `apps/web/src/infrastructure/**`, `apps/web/src/di/**`
- `apps/web/src/presentation/**`, `apps/web/src/app/**`, `apps/web/src/i18n/**`
- `crates/opus-wasm/` (novo crate Rust WebAssembly)
- `apps/web/package.json`, `apps/web/.env.example`, `docker-compose.yml`
