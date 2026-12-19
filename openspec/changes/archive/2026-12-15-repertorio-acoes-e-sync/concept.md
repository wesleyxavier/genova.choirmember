## Visão

**Problema:** Com a remoção dos mocks estáticos, a tela `/repertorio` inicia vazia quando não há músicas no `IndexedDB`, sem botão de ação (`+ Mais músicas`) previsto em `docs/design/coralista-repertorio-desktop.png` e sem sincronização automática/manual das pastas do Dropbox/Google Drive.
**Solução:** Restaurar o botão `+ Mais músicas` (`bg-[#F6E0BF]`) fiel ao design Alvorada Arcade na tela `/repertorio` (direcionando o regente para `/gerenciar` ou carregando mais itens) e adicionar sincronização de músicas a partir dos provedores configurados (`GET /api/storage/list?provider=...`) usando `detectVoiceLabelFromPath`.
**Usuários-alvo:** Regentes e Coralistas.
