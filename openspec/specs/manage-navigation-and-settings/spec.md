# manage-navigation-and-settings Specification

## Purpose

TBD - created by archiving change configuracoes-storage-e-abas-gerenciar. Update Purpose after archive.

## Requirements

### Requirement: Menu e Cabeçalho Consistentes em Todas as Telas
`ScreenHeader`, `TopNav` e `BottomNav` SHALL manter a mesma estrutura, identidade (`Coral Jardim Alvorada`) e links de navegação em todas as rotas (`/`, `/repertorio`, `/gerenciar`, `/configuracoes`), variando apenas o pill ativo.

#### Scenario: Navegação mantém cabeçalho e menu fixos
- **WHEN** o usuário navega de `/` para `/repertorio`, `/gerenciar` ou `/configuracoes`
- **THEN** o cabeçalho verde mantém a mesma identidade e barra de navegação sem alterar layout ou remover links.

### Requirement: Configurações Globais de Provedor de Storage
A rota `/configuracoes` SHALL permitir ao regente selecionar o provedor global ativo (**Google Drive** ou **Dropbox**), persistindo em `localStorage` e aplicando automaticamente em `CompositeFileStorage`, uploads de músicas avulsas, apresentações e importações de pastas.

#### Scenario: Regente define provedor padrão em Configurações
- **WHEN** o regente seleciona `Google Drive` ou `Dropbox` em `/configuracoes`
- **THEN** todos os uploads e listagens passam a usar o provedor selecionado sem repetir o seletor dentro de `Nova Apresentação`.

### Requirement: Separação por Abas em `/gerenciar`
A tela `/gerenciar` SHALL separar os fluxos em 3 abas distintas:
1. **Músicas:** listar/criar/editar músicas avulsas e seus arquivos.
2. **Importar Pasta:** selecionar pasta local/nuvem e organizar no modal de hierarquia padrão.
3. **Apresentações / Temas:** criar/editar apresentação e vincular músicas existentes do acervo (ou puxar nova música via atalho).

#### Scenario: Regente alterna entre Músicas, Importar Pasta e Apresentações
- **WHEN** o regente clica nas abas de `/gerenciar`
- **THEN** cada aba exibe apenas o fluxo correspondente, sem misturar formulários na mesma tela.
