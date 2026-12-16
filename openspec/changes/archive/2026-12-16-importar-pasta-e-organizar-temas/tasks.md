## 0. Branch
- [x] Create worktree `worktrees/feature/importar-pasta-e-organizar-temas` from `develop`

## 1. Parser para o Padrão Único & Use Case
- [x] Criar `folder-hierarchy-parser.service.ts` convertendo pastas reais (`Presbiteriana Jardim Alvorada Maringá\2026`, `Luzamor\2026`) para o padrão `/nome da pasta/ → Letras/, Partituras/, Nome da Musica/ (<naipe>_<nome_musica>)` ou modo avulso com testes unitários
- [x] Criar `ImportFolderUseCase` e `LinkSongsToPresentationUseCase` persistindo a árvore confirmada no modal no `IndexedDB` e no provedor ativo

## 2. Botão Selecionar Pasta + Modal Interativo (Drag & Drop Interno) + Temas + Alerta
- [x] Adicionar botão `Selecionar pasta` no `ManageScreen.tsx` (pasta local `webkitdirectory` ou nuvem)
- [x] Criar `FolderHierarchyOrganizerModal.tsx` com: modo Tema ou Avulso, edição do nome da pasta raiz, músicas e PDFs; drag & drop de itens entre pastas; criação de nova pasta de música; e trava impedindo hierarquia fora do padrão
- [x] Exibir alerta na tela de visualização/ensaio quando música avulsa não possuir PDF de letra nem de partitura
- [x] Adicionar organizador de vínculos `Música ↔ Tema/Apresentação` desacoplado da criação de música
- [x] Adicionar chaves i18n (`pt-BR`, `en-US`, `es-ES`)

## 3. Testes, Arquivamento & PR
- [x] Adicionar testes E2E Playwright cobrindo seleção de pasta, edição no modal, criação de pasta, drag & drop entre pastas e trava de hierarquia
- [x] Executar `npm test`, `npm run build` e `npm run test:e2e` e confirmar 100% verde
- [x] Atualizar `README.md`/`AGENTS.md`, arquivar via `openspec archive` antes do PR, commitar, push e abrir PR (somente após autorização explícita)
