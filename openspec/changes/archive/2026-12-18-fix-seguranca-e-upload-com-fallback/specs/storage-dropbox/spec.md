## REMOVED Requirements

### Requirement: Configurador de Provedores de Storage
**Reason**: Há um único storage (GridFS). Não há provedor para escolher.
**Migration**: Ver `file-storage`.

### Requirement: Integração Dropbox API v2 e Sync via Web Worker + Rust WASM (`worker/`)
**Reason**: Dropbox desativado. O código do gateway permanece.
**Migration**: Ver `file-storage`.
