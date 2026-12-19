# repertoire-actions Specification

## Purpose

TBD - created by archiving change repertorio-acoes-e-sync. Update Purpose after archive.

## Requirements

### Requirement: Botão `+ Mais músicas` Fiel ao Design Alvorada Arcade
A tela `/repertorio` SHALL exibir o botão `+ Mais músicas` (`bg-[#F6E0BF] text-[#2B2118] rounded-full`) abaixo da grade de músicas e no estado vazio, conforme `docs/design/coralista-repertorio-desktop.png` e `coralista-repertorio-mobile.png`.

#### Scenario: Repertório vazio em modo regente
- **WHEN** `/repertorio` não possui músicas e o usuário está em modo `conductor`
- **THEN** exibe o estado vazio com o botão `+ Mais músicas` direcionando para `/gerenciar` para cadastrar novas músicas.

### Requirement: Sincronização com Provedores de Storage no `/repertorio`
Quando houver provedor de storage configurado (`Dropbox` ou `Google Drive`), `/repertorio` SHALL permitir sincronizar as pastas da nuvem (`GET /api/storage/list`) classificando PDFs e naipes via `detectVoiceLabelFromPath`.

#### Scenario: Sincronizar músicas da nuvem
- **WHEN** usuário aciona sincronização no `/repertorio` com provedor ativo
- **THEN** o app lista as pastas/arquivos, cria/atualiza músicas no `IndexedDB` e exibe os cards na grade.

### Requirement: Docker Compose com `.env` e Script de Deploy Fly.io
O repositório SHALL fornecer `docker-compose.yml` lendo `apps/web/.env` (porta padrão `3001`) e script de deploy para o app Fly.io existente (`web-radiant-sunbeam-7663` em `apps/web/fly.toml`).

#### Scenario: Subir container local e publicar no Fly.io
- **WHEN** o usuário executa `docker compose up --build` ou `scripts/deploy-fly.ps1`
- **THEN** o container local sobe na porta `3001` com as variáveis de `apps/web/.env` e o script executa novo deploy em `web-radiant-sunbeam-7663` sem expor segredos no console.
