# storage-dropbox Specification

## Purpose

TBD - created by archiving change remover-mocks-e-integrar-dropbox. Update Purpose after archive.

## Requirements

### Requirement: Remoção de Mocks Estáticos
O app SHALL iniciar sem dados fake pré-populados (`indexeddb-seed.ts` removido).

#### Scenario: Primeira abertura com banco vazio
- **WHEN** o usuário abre o app sem dados prévios
- **THEN** o `IndexedDB` permanece vazio (`0` apresentações, `0` músicas) exibindo os estados vazios da UI.

### Requirement: Configurador de Provedores de Storage
O sistema SHALL verificar provedores configurados no `.env.local` (`DROPBOX_*`, futuro `GOOGLE_DRIVE_*`) e aplicar a regra na criação de apresentação/pasta: `0` ativos bloqueia criação; `1` ativo seleciona automaticamente; `2+` ativos exibe seletor na UI.

#### Scenario: Nenhum provedor configurado
- **WHEN** `0` provedores estão ativos e o regente tenta criar apresentação
- **THEN** a UI bloqueia a criação e orienta configurar um provedor (ex.: Dropbox no `.env.local`).

### Requirement: Integração Dropbox API v2 e Sync via Web Worker + Rust WASM (`worker/`)
O backend Next.js SHALL expor `/api/storage/dropbox/*` para upload/listagem/download. Ao abrir o app, um Web Worker SHALL baixar em background os arquivos da apresentação atual e salvar no `IndexedDB`/`Cache API` do celular (padronizando WAV/FLAC via crate Rust WASM em `worker/`).
