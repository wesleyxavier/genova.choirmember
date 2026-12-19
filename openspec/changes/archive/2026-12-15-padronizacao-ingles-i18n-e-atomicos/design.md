# Design — Padronização em Inglês, i18n e Componentes Atômicos

- **`src/domain/`**: `Choir`, `Presentation`, `Song`, `SongFile`, `IChoirRepository`, `IPresentationRepository`, `ISongRepository`, `IFileStorage`, `song.service.ts`.
- **`src/application/`**: `LoadHomeUseCase`, `ListRepertoireUseCase`, `SavePresentationUseCase`, `SaveSongUseCase`, `UploadFileUseCase`, `DeleteSongPermanentlyUseCase`.
- **`src/i18n/`**: `types.ts`, `pt-br.ts`, `en-us.ts`, `es-es.ts`, `use-i18n.ts`.
- **`src/presentation/components/`**:
  - `atoms/`: `Button`, `Badge`, `Toast`, `Card`, `IconCircle`
  - `molecules/`: `MetricCard`, `AttentionRow`, `SongCard`, `AudioTrackRow`, `PresentationModal`
  - `organisms/`: `TopNav`, `BottomNav`, `HomeHeader`, `ManageAccordion`, `ManageSongForm`
