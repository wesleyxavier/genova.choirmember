# Spec — Importação de Pasta com Modal de Hierarquia Padrão

## ADDED Requirements

### Requirement: Seleção de Pasta e Conversão para o Padrão (Tema ou Avulso)
Ao clicar no botão de selecionar pasta e escolher uma pasta, o sistema SHALL analisar a hierarquia atual e abrir um modal com a sugestão em um dos dois modos:
- **Tema/Apresentação:** `/nome da pasta/` → `Letras/` (obrigatório se não houver `Partituras/`), `Partituras/` (obrigatório se não houver `Letras/`), `<Nome da Musica>/` (`<naipe>_<nome_musica>`).
- **Música em Avulso:** `<Nome da Musica>/` → `<naipe>_<nome_musica>`, `pdf partitura (opcional)`, `pdf letra (opcional)`.

#### Scenario: Alerta quando música avulsa não tem letra nem partitura
- **WHEN** um usuário abre uma música avulsa que não possui PDF de letra nem PDF de partitura
- **THEN** a tela exibe um alerta claro informando que a música está sem letra e sem partitura.

### Requirement: Edição, Drag & Drop Interno e Trava de Hierarquia no Modal
Dentro do modal de sugestão, o regente SHALL poder editar nomes de pasta, músicas e PDFs, arrastar itens entre pastas, criar nova pasta de música e ser impedido de criar hierarquia diferente do padrão.

### Requirement: Organizar Músicas em Temas/Apresentações Após Importação
O `/gerenciar` SHALL permitir importar músicas sem exigir tema/apresentação e vincular/desvincular músicas do acervo a qualquer Tema/Apresentação posteriormente.
