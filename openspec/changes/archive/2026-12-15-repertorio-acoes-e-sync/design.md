# Design — Ações e Sync no Repertório

- **Use Case:** `SyncRepertoireFromStorageUseCase` em `src/application/use-cases/repertoire/sync-repertoire-from-storage.usecase.ts`, consultando `/api/storage/providers` e `/api/storage/list?provider=...` e usando `detectVoiceLabelFromPath` para agrupar arquivos em músicas no `ISongRepository`.
- **UI:** `RepertoireScreen.tsx` renderiza o botão `+ Mais músicas` (`bg-[#F6E0BF]`) e botão de sincronização quando houver provedores ativos, usando `useI18n()`.
- **Docker Compose:** `docker-compose.yml` na raiz com serviço `web`, `build: ./apps/web`, `env_file: ./apps/web/.env`, `ports: ["${PORT:-3001}:3001"]`; `apps/web/Dockerfile` atualizado para `ENV PORT=3001` e `EXPOSE 3001`.
- **Fly.io Deploy Script:** `scripts/deploy-fly.ps1` valida `flyctl`/`fly` no PATH, executa `fly deploy --config apps/web/fly.toml --dockerfile apps/web/Dockerfile` no app `web-radiant-sunbeam-7663` (com flag opcional `-SyncSecrets` importando variáveis de `apps/web/.env` via stdin sem imprimir valores).
