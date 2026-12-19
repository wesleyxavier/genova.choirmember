## ADDED Requirements

### Requirement: Naipes cadastráveis e perfil do coral em Configurações
O sistema SHALL armazenar `name`, `regenteName` e `voices` (`id`, `name`, `abbr`, `aliases`, `order`, `active`) na coleção `choirs`, iniciando com Soprano (`S`), Contralto (`C`), Tenor (`T`) e Baixo (`B`).

#### Scenario: CRUD de naipes e proteção contra exclusão com arquivos
- **WHEN** o regente cria, renomeia, reordena ou desativa um naipe em `/configuracoes` (`POST /api/choir`)
- **THEN** o servidor persiste `choirs.voices` e impede exclusão física de qualquer naipe que possua arquivos vinculados em `songs.assets` (permitindo apenas `active: false`)

#### Scenario: Saudação dinâmica com nome do regente e do coralista
- **WHEN** o regente ou coralista acessa `/`
- **THEN** o painel do regente exibe o nome de `choirs.regenteName` (ou "regente" se vazio) e o painel do coralista exibe o nome salvo localmente no primeiro acesso (ou "coralista" se vazio)
