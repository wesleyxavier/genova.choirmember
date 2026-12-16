# Design — Modal de Hierarquia Padrão com Drag & Drop Interno

- **Domínio (`src/domain/services/folder-hierarchy-parser.service.ts`):** `parseToStandardHierarchy(rootName, entries)` converte pastas reais para `StandardHierarchyTree` (`mode: "theme" | "standalone"`, `rootFolderName`, `lyricsPdfs`, `sheetPdfs`, `songs`).
- **Aplicação (`src/application/use-cases/manage/import-folder.usecase.ts` e `link-songs-to-presentation.usecase.ts`):** persistem a árvore confirmada e permitem vincular/desvincular músicas a Temas/Apresentações.
- **UI (`/gerenciar` e visualização):** botão `Selecionar pasta` abre `FolderHierarchyOrganizerModal.tsx` (edição de nomes, drag & drop interno entre pastas, `+ Nova pasta de música`, trava contra hierarquia fora do padrão); seção `Organizar por Tema / Apresentação`; alerta na música avulsa sem PDF.
