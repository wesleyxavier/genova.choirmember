# repertorio-e-estudo Specification

## Purpose

TBD - created by archiving change etapa-1-hub-repertorio. Update Purpose after archive.

## Requirements

### Requirement: Tela Inicial (`Início`) Fiel ao Design em Modo Regente e Coralista
A rota `/` SHALL renderizar o layout de referência "Alvorada Arcade":
- Em modo `regente`: coluna `Seu coral` (`Copiar link` sem código de acesso, métricas locais do `IndexedDB`, card `Precisa de atenção` clicável para edição, 4 atalhos sendo `Convidar membros` e `Estatísticas` desabilitados) + coluna `Seu ensaio` (`Continue de onde parou` com botão `Estudar` desabilitado nesta fase e atalhos `Treinar`/`Desafios` desabilitados).
- Em modo `coralista`: `Continue de onde parou`, `Recado do regente`, `Novidades` (selos `Novo` / `Atualizado` e link `Ver repertório >`) e atalhos (`Repertório`, `Treinar` [desabilitado], `Desafios` [desabilitado]).

#### Scenario: Clique em item de "Precisa de atenção" no Início do Regente
- **WHEN** o regente clica em uma música listada em `Precisa de atenção` (ex.: `Sem PDF`)
- **THEN** o sistema navega para `/gerenciar` com aquela música aberta para edição.

### Requirement: Repertório por Apresentações (`atual` vs `passado`), Link Drive e Busca sem Acento
A rota `/repertorio` SHALL listar músicas agrupadas por **Apresentações** divididas entre **Próxima Apresentação (`atual`)** e **Apresentações Passadas (`passado`)**, com busca instantânea por título ignorando acentos e maiúsculas, cartões em 2 colunas (desktop) / 1 coluna (mobile) exibindo faixas disponíveis (`Completa`, `Sem vocais`, `Soprano`, `Contralto`, `Tenor`, `Baixo`), selos `Novo` / `Atualizado`, sincronização em lote na apresentação `atual` e link opcional do **Google Drive** + carregamento 1 a 1 nas apresentações `passado`. A Tela de Estudo (`/m/[id]`) fica para a Próxima Fase.

#### Scenario: Busca sem acento entre apresentações
- **WHEN** o usuário digita `cancao` na barra `Buscar música...`
- **THEN** músicas com título `Canção da Alvorada` aparecem filtradas; sem resultados, exibe `Nenhuma música encontrada` e botão `Limpar busca`.

#### Scenario: Apresentação passada exibe link do Google Drive
- **WHEN** o usuário seleciona uma apresentação marcada como `passado` que possui link do Drive
- **THEN** o link do Google Drive fica acessível no topo da apresentação e suas músicas não disparam cache em lote.
