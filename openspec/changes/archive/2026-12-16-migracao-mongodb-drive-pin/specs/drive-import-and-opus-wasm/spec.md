## ADDED Requirements

### Requirement: Importação com revisão e conversão Opus via Rust WebAssembly
O sistema SHALL importar pastas do computador e do Google Drive com tela de revisão (`R10`), copiar os originais intactos para `"Kit de Ensaio"` no Drive e converter áudios para Opus no navegador do regente via Web Worker Rust WASM.

#### Scenario: Reconhecimento por naipes cadastrados e revisão
- **WHEN** o regente seleciona uma pasta do computador ou Google Drive (`R8–R10`)
- **THEN** o sistema reconhece músicas, tipos fixos (`todos`, `playback`, `partitura`, `letra`) e naipes pelos `aliases` ativos de `choirs.voices`, permitindo corrigir naipes e escolher entre criar apresentação ou apenas músicas na biblioteca

#### Scenario: Cópia do original e conversão assíncrona para Opus
- **WHEN** o regente confirma a importação (`POST /api/import/google-drive`)
- **THEN** o app copia os originais para `"Kit de Ensaio"` com `conversion: 'pendente'` (tocável imediatamente) e o Web Worker Rust WASM converte cada áudio para Opus (64 kbps mono para naipes; 96 kbps estéreo para Playback e Completa), salvando `songs.assets[].opus` e atualizando `conversion: 'pronto'`
