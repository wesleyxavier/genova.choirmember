# Proposal — Menu Consistente, Configurações Globais de Storage e Abas em Gerenciar

## Why
1. `ScreenHeader` hoje troca o texto do cabeçalho entre `Início` (`Coral Jardim Alvorada`) e `/repertorio` / `/gerenciar`, quebrando a consistência visual do menu ao navegar.
2. O seletor de provedor (`Google Drive` vs `Dropbox`) fica dentro de `Nova Apresentação`, deixando músicas avulsas e importações sem provedor definido de forma clara.
3. Em `/gerenciar`, tudo aparece junto na mesma tela (`Nova Apresentação`, `Nova Música`, `Selecionar pasta`, `Organizar Temas`).

## What Changes
1. **Menu e Header Fixos Consistentes (`ScreenHeader` + `TopNav` + `BottomNav`):** manter a mesma identidade, altura e itens de navegação em todas as telas (`Início`, `Repertório`, `Gerenciar`, `Configurações`), sem alterar o layout do topo ao trocar de rota.
2. **Tela de Configurações (`/configuracoes`):** o regente escolhe uma única vez o provedor global ativo (**Google Drive** ou **Dropbox**), aplicando em músicas avulsas, apresentações e importações (removendo o seletor repetido de `ManagePresentationForm`).
3. **`/gerenciar` Separado por Abas Claras:**
   - **Aba `Músicas`:** cadastro/edição de músicas do acervo + fila de arquivos até `Salvar`.
   - **Aba `Importar Pasta`:** botão `Selecionar pasta` + modal `FolderHierarchyOrganizerModal`.
   - **Aba `Apresentações / Temas`:** criar/editar apresentação, vincular músicas já existentes do acervo/Drive (clique ou drag & drop) e atalho rápido para puxar/criar música se ainda não existir.
