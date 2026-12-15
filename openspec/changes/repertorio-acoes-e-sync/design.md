# Design — Ações e Sync no Repertório

- **Use Case:** `SyncRepertoireFromStorageUseCase` em `src/application/use-cases/repertoire/sync-repertoire-from-storage.usecase.ts`, consultando `/api/storage/providers` e `/api/storage/list?provider=...` e usando `detectVoiceLabelFromPath` para agrupar arquivos em músicas no `ISongRepository`.
- **UI:** `RepertoireScreen.tsx` renderiza o botão `+ Mais músicas` (`bg-[#F6E0BF]`) e botão de sincronização quando houver provedores ativos, usando `useI18n()`.
