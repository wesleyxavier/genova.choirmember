# Design — Upload Drag & Drop e Seletor de Pastas

- **`StorageFolderPicker` + Hook `useStorageFolders`:** busca `/api/storage/list?provider=${selectedProviderId}`, filtra `isFolder === true` e expõe lista de pastas para `ManagePresentationForm` e `ManageSongForm`.
- **`SongDropZone`:** recebe `FileList` via `onDrop` ou clique, usa `detectVoiceLabelFromPath(file.name)` para mapear `("pdf", "PDF")` ou `("audio", AudioLabel)`.
- **Auto-save em `Nova Música`:** se `selectedSong` for `null` no momento do upload/drop e `title.trim()` estiver preenchido, `ManageScreen` salva a música primeiro (`saveSongUseCase.execute`) e em seguida envia os arquivos para `uploadFileUseCase.execute`.
