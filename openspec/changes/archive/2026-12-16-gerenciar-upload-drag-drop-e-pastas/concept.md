## Visão

**Problema:** No `/gerenciar`, o regente precisa: (1) salvar a música antes de liberar o upload de PDF/áudios, (2) digitar manualmente o nome da pasta sem listar pastas existentes do Dropbox/Google Drive, e (3) clicar em cada faixa uma por uma sem suporte a arrastar e soltar (drag & drop).
**Solução:** Evoluir o `/gerenciar` mantendo o design Alvorada Arcade:
1. **Seletor de pastas do Drive/Dropbox:** listar pastas existentes (`isFolder: true` via `/api/storage/list?provider=...`) em autocomplete/dropdown para escolher uma pasta existente ou digitar uma nova.
2. **Drag & Drop + Detecção de Naipe:** permitir arrastar múltiplos arquivos (`.pdf`, `.mp3`, `.m4a`, `.wav`, `.aac`) para a área da música, classificando automaticamente cada arquivo via `detectVoiceLabelFromPath` (com revisão antes/depois do envio).
3. **Upload direto na criação:** permitir anexar PDF e áudios já no formulário de `Nova Música` (salvando a música automaticamente no primeiro upload ou no `Salvar` único).
**Usuários-alvo:** Regentes.
