# code-standards-and-i18n Specification

## Purpose

TBD - created by archiving change padronizacao-ingles-i18n-e-atomicos. Update Purpose after archive.

## Requirements

### Requirement: Nomenclatura 100% em Inglês
Todos os arquivos, classes, interfaces, métodos, propriedades, DTOs e erros em `apps/web/src/` SHALL ser nomeados exclusivamente em inglês.

### Requirement: Suporte i18n em 3 Idiomas (`pt-BR`, `en-US`, `es-ES`)
Todos os textos visíveis, placeholders, mensagens de erro e toasts SHALL ser servidos via `src/i18n/` nos idiomas `pt-BR` (padrão), `en-US` e `es-ES`, com troca dinâmica na UI.

#### Scenario: Troca de idioma para inglês ou espanhol
- **WHEN** o usuário alterna o idioma para `en-US` ou `es-ES`
- **THEN** toda a interface e feedbacks são exibidos no idioma selecionado.

### Requirement: Componentização Atômica React
Componentes de UI SHALL ser organizados em `atoms/`, `molecules/` e `organisms/` com responsabilidade única e tamanho reduzido.
