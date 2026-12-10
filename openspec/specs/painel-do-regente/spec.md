# painel-do-regente Specification

## Purpose

TBD - created by archiving change etapa-1-hub-repertorio. Update Purpose after archive.

## Requirements

### Requirement: Layout Mestre-Detalhe de Gerenciar Repertório
A rota `/gerenciar` SHALL seguir o layout das imagens de referência: coluna esquerda com acordeão de Apresentações (`atual` / `passado`), badges de situação (`Pronta`, `Sem PDF`, `Sem áudio`, `Em edição`), botões `+ Nova música` e `+ Nova apresentação`; coluna direita (ou formulário dedicado no mobile) com edição da música selecionada.

#### Scenario: Criar ou editar apresentação (`atual` / `passado` + link Drive)
- **WHEN** o regente clica em `+ Nova apresentação` ou edita uma existente definindo status (`atual` ou `passado`) e link opcional do Google Drive
- **THEN** a apresentação é persistida no `IndexedDB` e atualizada imediatamente em `/repertorio` e `/gerenciar`.

### Requirement: Cadastro, Upload de PDF/Áudios no IndexedDB e Preview Inline
O formulário de música SHALL permitir editar `Título *`, `Apresentação *`, `Observação (opcional)`, `Letra / partitura (PDF)` (até 10 MB, com `Visualizar`, `Substituir`, `⬇`) e faixas de áudio (`Completa`, `Sem vocais`, `Soprano`, `Contralto`, `Tenor`, `Baixo`, com player inline `▶`, `Substituir`, `⬇`), persistindo os binários no `IndexedDB` por trás da interface `IArquivoStorage` e mantendo `Copiar link da música`.

#### Scenario: Regente sobe PDF e áudios no IndexedDB
- **WHEN** o regente preenche o título, anexa um PDF (<= 10 MB) e/ou áudios (`Completa`, `Sem vocais`, naipes) e clica em `Salvar alterações`
- **THEN** os arquivos são salvos no `IndexedDB`, a situação da música atualiza em `Precisa de atenção` / `Gerenciar` e as faixas aparecem no `Repertório`.

### Requirement: Exclusão Permanente de Música (Sem Lixeira)
O botão `Excluir` no formulário de edição SHALL pedir confirmação e remover a música e seus arquivos do `IndexedDB` definitivamente (sem Lixeira e sem retenção de 30 dias).

#### Scenario: Regente exclui música permanentemente
- **WHEN** o regente clica em `Excluir` e confirma a remoção
- **THEN** a música e seus arquivos desaparecem imediatamente do `IndexedDB`, do `Gerenciar`, do `Repertório` e do `Início`.
