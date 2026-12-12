# Proposal: Regente — Completar Gerenciar e Tela de Membros

## Contexto
Completar a visão do Regente conforme o PRD:
- **UC-07 (`/gerenciar`)**: Adicionar Lixeira com retenção de 30 dias (mover para lixeira, restaurar, excluir definitivamente), troca do código de acesso do coral e barra de uso de espaço (limite 300 MB).
- **UC-08 (`/membros`)**: Nova tela de Membros do Coral para convidar por e-mail Google, gerar mensagem de convite para WhatsApp, filtrar membros, alterar papel (`Coralista` / `Regente`) e remover acesso (protegendo o último regente).

## Escopo
- Domínio e repositórios locais (`IndexedDB`) para membros (`MembroCoral`), lixeira (`excluidaEm` em `Musica`), cota de espaço e código do coral.
- Atualização de `TelaGerenciar.tsx`, `TelaInicio.tsx` (habilitar atalho `Convidar membros` -> `/membros`) e criação de `TelaMembros.tsx` + rota `/membros`.
- Testes unitários (Vitest) 100% e E2E (Playwright) cobrindo UC-07 e UC-08.
