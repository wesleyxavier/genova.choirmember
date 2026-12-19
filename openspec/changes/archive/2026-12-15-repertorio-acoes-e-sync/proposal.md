# Proposal — Ações e Sincronização na Tela de Repertório

## Why
Na tela `/repertorio`, o estado vazio atual não oferece caminho para incluir novas músicas nem sincroniza arquivos já existentes no Dropbox/Google Drive, além de faltar o botão `+ Mais músicas` de `docs/design/coralista-repertorio-desktop.png` e `coralista-repertorio-mobile.png`.

## What Changes
1. Adicionar o botão `+ Mais músicas` (`bg-[#F6E0BF] text-[#2B2118] rounded-full font-bold`) em `RepertoireScreen.tsx`, tanto abaixo da grade de músicas quanto no estado vazio (navegando para `/gerenciar` em modo `conductor` ou sincronizando/carregando mais músicas).
2. Adicionar botão/ação de sincronizar do storage configurado (`Dropbox` / `Google Drive` via `GET /api/storage/list`) para importar pastas humanas e arquivos com `detectVoiceLabelFromPath`.
3. Adicionar `docker-compose.yml` na raiz lendo `apps/web/.env` (porta `3001`) e ajustar `apps/web/Dockerfile` para respeitar `PORT=3001`.
4. Criar script de deploy para o Fly.io (`scripts/deploy-fly.ps1`) apontando para o app existente `web-radiant-sunbeam-7663` (`apps/web/fly.toml`).
5. Atualizar i18n (`pt-BR`, `en-US`, `es-ES`), testes unitários (Vitest) e E2E (Playwright).
