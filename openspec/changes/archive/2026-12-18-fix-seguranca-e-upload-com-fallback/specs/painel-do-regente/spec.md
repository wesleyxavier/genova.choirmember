## REMOVED Requirements

### Requirement: Cadastro, Upload de PDF/Áudios no IndexedDB e Preview Inline
**Reason**: Os binários passam a ser gravados no MongoDB (GridFS).
**Migration**: Ver `file-storage`, requisito "Arquivos gravados no MongoDB".

### Requirement: Exclusão Permanente de Música (Sem Lixeira)
**Reason**: O app já tem Lixeira; a exclusão definitiva acontece a partir dela.
**Migration**: Ver `file-storage`, requisito "Exclusão definitiva apaga os arquivos".
