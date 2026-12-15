## Visão

**Problema:** O app atual só integra `DropboxApiGateway`, usa `songId` (UUID) nos caminhos e não permite apontar para pastas reais já organizadas por humanos no **Dropbox** ou **Google Drive**.
**Solução:** Implementar `GoogleDriveApiGateway` (Service Account) ao lado de `DropboxApiGateway`, suportando **dois modos de organização humana** na raiz da sala:
1. **Por Música (padrão/direto):** `<Raiz>/<Nome da Música>/...` (ex.: `AQUARELA DO BRASIL/`, `GAROTA DE IPANEMA/`), sem exigir pasta de apresentação.
2. **Por Apresentação (opcional):** `<Raiz>/<Nome da Apresentação>/...` (ex.: `KIT UM NATAL PARA RECORDAR/`, `NATAL 2026/`), contendo subpastas por música ou por naipe (`Soprano - ...`, `Contralto - ...`, `Tenor - ...`, `Baritono - ...`, `Playbacks/`, `partitura.pdf`).
Inclui **apontamento de pasta existente** (o usuário cria/edita no Drive/Dropbox e o app só aponta ou cria sob demanda) e **reconhecimento automático de naipe/tipo** pelo nome do arquivo/pasta (`soprano`, `contralto`/`alto`, `tenor`, `baritono`/`baixo`, `tutti`/`completa`, `playback`/`instrumental`, `.pdf`).
**Usuários-alvo:** Regentes e Coralistas da IPB do Jardim Alvorada.
