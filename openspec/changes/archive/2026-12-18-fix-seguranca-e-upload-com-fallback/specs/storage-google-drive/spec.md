## REMOVED Requirements

### Requirement: Provedor Google Drive via Service Account
**Reason**: Google Drive desativado por decisão do dono do projeto. O código do gateway permanece.
**Migration**: Arquivos usam `file-storage` (GridFS). Reativar o Drive exige uma change nova, com correção do callback OAuth e do endpoint público de conexão.

### Requirement: Pastas Humanas por Música (Padrão) ou Apresentação (Opcional)
**Reason**: Não há pastas na nuvem enquanto Drive e Dropbox estão desativados.
**Migration**: Os arquivos são vinculados à música pelo `SongFile`.
