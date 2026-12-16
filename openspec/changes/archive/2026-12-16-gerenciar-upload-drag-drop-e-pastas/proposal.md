# Proposal — Drag & Drop, Seletor de Pastas e Upload Direto no Gerenciar

## Why
Atualmente `ManageSongForm` exige salvar a música antes de enviar arquivos, `ManagePresentationForm` exige digitar o nome da pasta de memória e o upload não aceita arrastar e soltar (drag & drop).

## What Changes
1. **Seletor de pastas existentes (`ManagePresentationForm` / `StorageFolderPicker`):** consultar `/api/storage/list?provider=...` filtrando `isFolder: true` para listar pastas do Dropbox/Google Drive com opção de selecionar existente ou criar nova.
2. **Drag & Drop com auto-detecção (`ManageSongForm` / `DropZoneUpload`):** área de arrastar e soltar arquivos (PDF + áudios) que usa `detectVoiceLabelFromPath` para preencher automaticamente os slots (`PDF`, `Completa`, `Sem vocais`, `Soprano`, `Contralto`, `Tenor`, `Baixo`).
3. **Upload direto em `Nova Música`:** permitir anexar arquivos antes de salvar a música (criando o registro da música automaticamente ao enviar ou em lote no `Salvar`).
4. **Qualidade:** i18n (`pt-BR`, `en-US`, `es-ES`), testes Vitest, E2E Playwright e arquivamento antes do PR.
