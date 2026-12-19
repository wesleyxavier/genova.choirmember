## ADDED Requirements

### Requirement: Navegação e Telas da Etapa 1 com nova identidade visual
O sistema SHALL implementar o menu superior fixo de 64 px, o menu do avatar e todas as telas da Etapa 1 (`R1–R17` e `C1–C5`) seguindo a nova proposta visual HTML (substituindo "Alvorada Arcade").

#### Scenario: Menu superior e troca de modo por papel
- **WHEN** o usuário navega como Coralista ou Regente (desktop ou celular)
- **THEN** o menu exibe apenas os itens permitidos ao papel (sem Treinar nem Desafios) e o menu do avatar reúne modo (com `PinModal`), naipe, idioma (`PT | EN | ES`) e sair do modo regente

#### Scenario: Estados padrão de toda tela de lista
- **WHEN** qualquer lista (Biblioteca, Apresentações, Repertório, Recados, Lixeira) está carregando, vazia, sem resultado na busca, com erro de conexão ou offline
- **THEN** exibe o estado correspondente (skeleton cinza, vazio, sem resultado, erro com "Tentar de novo", ou faixa amarela offline com última lista salva), com alvos de toque >= 44 px e contraste >= 4,5:1
