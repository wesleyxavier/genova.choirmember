> **N/A — Sem alteração de design.** O dono definiu que as telas existentes não mudam: layout, componentes, cores e navegação permanecem como estão (`ManageSongForm`, `SongDropZone`, `SongFileActions`, visualizador de PDF, player e `openConfirmDialog`).

## Escopo de interface desta change

- Nenhuma tela, wireframe ou componente visual novo.
- O fluxo de envio, download e exclusão usa os mesmos componentes; a mudança é de comportamento por baixo (upload direto ao Blob, URL temporária, conversão para `.m4a`).
- Os textos já existentes de erro e de limite (`4,5 MB`) são ajustados nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`) em `apps/web/src/i18n/`, sem string fixa na UI. Isso não altera o design.
- As validações de UC-01, UC-03 e UC-04 reaproveitam as mensagens e estados que a UI atual já exibe para erro de arquivo.
