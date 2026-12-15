## UC-01: Configurador de Storage e Criação de Apresentação
**Ator:** Regente | **Tipo:** `Frontend + Backend`
- `0` provedores -> bloqueia; `1` provedor -> automático; `2+` -> escolhe.

## UC-02: Upload e Leitura de Músicas no Dropbox
**Ator:** Regente | **Tipo:** `Frontend + Backend`
- Upload pelo `/gerenciar` -> `/api/storage/dropbox/upload` -> arquivo salvo na pasta da apresentação no Dropbox.

## UC-03: Download em Background (Web Worker + Rust WASM `worker/`)
**Ator:** Coralista | **Tipo:** `Frontend only`
- Ao abrir o app, Web Worker baixa da apresentação atual -> se WAV/FLAC, padroniza via `worker/` (Rust WASM) -> grava no `IndexedDB`/`Cache API` do celular.
