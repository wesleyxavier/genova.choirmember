# alvorada-arcade-design Specification

## Purpose

TBD - created by archiving change restaurar-design-alvorada-arcade. Update Purpose after archive.

## Requirements

### Requirement: Fidelidade Visual Completa ao Design "Alvorada Arcade"
Todas as telas (`HomeScreen`, `RepertoireScreen`, `ManageScreen`, `TopNav`, `BottomNav`) SHALL reproduzir fielmente o layout, cores, tipografia e estrutura do commit `4aeb326` e das imagens em `docs/design/`, usando `useI18n()` (`pt-BR`, `en-US`, `es-ES`) e componentes atômicos em inglês.

#### Scenario: Início Regente e Coralista com layout Alvorada Arcade
- **WHEN** usuário acessa `/` em modo `conductor` ou `chorister`
- **THEN** exibe cabeçalho verde `#1F5236` com borda `#E8913A`, `Painel do Regente / Bem-vindo, Maestro!` (ou `Olá, Coralista!`), `PT | EN | ES`, `Modo coralista`/`Modo regente`, avatar branco, e as 2 colunas (`Seu coral` + `Seu ensaio` / `Continue de onde parou` + `Recado do regente` + `Novidades`) + `BottomNav` no mobile.

#### Scenario: Repertório e Gerenciar com layout Alvorada Arcade
- **WHEN** usuário acessa `/repertorio` ou `/gerenciar`
- **THEN** `/repertorio` exibe busca arredondada, pills `#1F5236`/`#F1E6D6`, grid 2 cols `.coral-music-card` com borda `#E5C99E`; `/gerenciar` exibe mestre-detalhe `.coral-card` (acordeão à esquerda + `+ Nova música` `#E07B2C` + formulário `Editar música` à direita com PDF, faixas `▶`, `Excluir` permanente e configurador de storage).
