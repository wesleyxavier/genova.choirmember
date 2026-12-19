# manage-upload-ux Specification

## Purpose

TBD - created by archiving change gerenciar-upload-drag-drop-e-pastas. Update Purpose after archive.

## Requirements

### Requirement: Seletor e Modal Explorador de Pastas (Dropbox / Google Drive)
Os formulários de **Apresentação** e de **Música** SHALL oferecer `StorageFolderPicker` + `StorageFolderBrowserModal` conectados a `/api/storage/list` e `POST /api/storage/folder`, permitindo selecionar pasta existente, criar nova pasta, digitar um nome ou deixar vazio (usando por padrão o nome em `snake_case` minúsculo sem acentos/especiais, ex.: `cantata_de_pascoa` / `grandioso_es_tu`).

#### Scenario: Regente navega, cria ou deixa pasta padrão snake_case
- **WHEN** o regente abre explorar pastas na Apresentação ou na Música e seleciona/cria uma pasta (ou deixa vazio)
- **THEN** o app usa a pasta escolhida ou gera automaticamente `nome_em_snake_case` na hierarquia `<pasta_apresentacao>/<pasta_musica>/<arquivo>`.

### Requirement: Drag & Drop, Múltiplos PDFs e Lista Dinâmica de Arquivos Enviados
`ManageSongForm` SHALL oferecer área de arrastar e soltar (drag & drop) aceitando múltiplos PDFs e áudios, exibindo um hint de sugestão (partitura PDF, completa, guia/sem vocais, soprano, contralto, tenor e baixo) e listando **apenas os arquivos efetivamente enviados** (sem grade fixa de faixas vazias).

#### Scenario: Arrastar múltiplos PDFs e áudios na música
- **WHEN** o regente arrasta `Partitura-Geral.pdf`, `Partitura-Tenor.pdf` e `Soprano.mp3` para a área de upload
- **THEN** o sistema mantém ambos os PDFs e o áudio `Soprano` ativos na lista de arquivos enviados (criando a música antes se ainda não estiver salva).
