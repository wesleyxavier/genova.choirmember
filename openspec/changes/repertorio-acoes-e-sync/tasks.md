## 0. Branch
- [ ] Create worktree `worktrees/feature/repertorio-acoes-e-sync` from `develop`

## 1. Sync & Use Case
- [ ] Criar `SyncRepertoireFromStorageUseCase` em `src/application/use-cases/repertoire/sync-repertoire-from-storage.usecase.ts` agrupando arquivos do Dropbox/Google Drive por pasta humana e `detectVoiceLabelFromPath`

## 2. UI Alvorada Arcade (`/repertorio`) + i18n
- [ ] Adicionar botão `+ Mais músicas` (`bg-[#F6E0BF]`) fiel a `docs/design/coralista-repertorio-*.png` no estado vazio e abaixo da grade em `RepertoireScreen.tsx`
- [ ] Adicionar ação de sincronização com provedores ativos e chaves i18n (`pt-BR`, `en-US`, `es-ES`)

## 3. Infraestrutura Docker Compose & Fly.io
- [ ] Criar `docker-compose.yml` lendo `apps/web/.env` na porta `3001` e atualizar `apps/web/Dockerfile` para `PORT=3001` / `EXPOSE 3001`
- [ ] Criar `scripts/deploy-fly.ps1` para publicar nova versão no app `web-radiant-sunbeam-7663` (`apps/web/fly.toml`)

## 4. Testes, Arquivamento & PR
- [ ] Adicionar testes unitários (Vitest) e E2E (Playwright) cobrindo estado vazio com `+ Mais músicas` e sincronização
- [ ] Executar `npm test`, `npm run build` e `npm run test:e2e` e confirmar 100% verde
- [ ] Atualizar `README.md`/`AGENTS.md`, arquivar via `openspec archive` antes do PR, commitar, push e abrir PR (somente após autorização explícita)
