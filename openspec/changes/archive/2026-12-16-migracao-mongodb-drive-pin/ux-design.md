# UX Design — Kit de Ensaio v3 (Etapa 1 Completa)

> Identidade visual: **nova proposta visual verde e creme** (referência em `Coral Jardim Alvorada — nova proposta visual - Etapa 1 (2).html`, substituindo o tema "Alvorada Arcade" terracota anterior). Quando copiada para `docs/design/proposta-visual-etapa-1.html`, os tokens exatos de cor/tipografia serão sincronizados em `docs/design-system.md`.

## Navegação Global

- **Menu superior fixo (64 px):** Início, Apresentações, Biblioteca (só Regente), Repertório (só Coralista), Recados. Treinar e Desafios ocultos nesta etapa.
- **Menu do avatar (`R17`):** modo (Coralista/Regente com `PinModal`), naipe, idioma (`PT | EN | ES`), Configurações, Lixeira, sair do modo regente.
- **Celular:** menu vira abas no topo (`Início`, `Repertório`) e avatar abre as opções.

## Inventário de Telas da Etapa 1

- **Regente:** `R1` Início (`/`), `R2` Apresentações (`/apresentacoes`), `R3` Modal Nova/Editar Apresentação, `R4` Montar Apresentação (`/apresentacoes/[id]`), `R4b` Gaveta Adicionar Músicas, `R5` Biblioteca (`/biblioteca`), `R6` Detalhe da Música (`/biblioteca/[id]`), `R7` Nova Música (`/biblioteca/nova`), `R8` Importar (`/importar`), `R9` Navegar Drive (`/importar/drive`), `R10` Revisão (`/importar/[jobId]`), `R11` Progresso (`/importar/[jobId]/progresso`), `R12` Histórico (`/importar/historico`), `R13` Recados (`/recados`), `R14` Configurações (`/configuracoes`), `R15` Lixeira (`/lixeira`), `R16` `PinModal`, `R17` Menu do avatar.
- **Coralista:** `C1` Primeiro acesso (`/bem-vindo`), `C2` Início (`/`), `C3` Repertório (`/repertorio`), `C4` Detalhe da Apresentação (`/apresentacoes/[id]`), `C5` Recados (`/recados`).

## Estados Obrigatórios e Acessibilidade

- **Estados de lista:** carregando (skeleton cinza), vazio, busca sem resultado, erro de conexão com "Tentar de novo", sem internet (faixa amarela + última lista salva).
- **Acessibilidade:** alvos de toque >= 44 px, contraste >= 4,5:1, rótulos para leitor de tela, durações em `MM:SS`, PT-BR claro e `useI18n()` em todos os textos.
