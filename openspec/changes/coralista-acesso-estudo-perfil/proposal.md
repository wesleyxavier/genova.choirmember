# Proposal: Coralista — Acesso, Estudo da Música e Perfil

## Contexto
O Hub de Repertório (`/`, `/repertorio`, `/gerenciar`) já está implementado em `IndexedDB`. Faltam as telas essenciais da visão do coralista na Etapa 1:
- **Tela 0 (`/acesso`)**: Primeiro acesso por código do coral e escolha de naipe padrão.
- **Tela 2 (`/estudo/[id]`)**: Estudo da música com PDF (rolagem/zoom) + player fixo de áudio com troca rápida de naipe, velocidade, repetição A–B e observação do regente.
- **Perfil (`/perfil`)**: Ajuste de naipe padrão, alternância do Modo Desafio e saída/troca de coral.

## Escopo
- Domínio e repositórios locais (`IndexedDB` / `localStorage`) para sessão de acesso do coralista, código do coral, naipe padrão e preferências.
- Rotas `/acesso`, `/estudo/[id]` e `/perfil`.
- Integração de navegação em `TopNav`, `BottomNav` e `TelaRepertorio` (abrir `/estudo/[id]`).
- Testes unitários (Vitest) 100% aprovados e testes E2E (Playwright) cobrindo UC-04, UC-05 e UC-06.
