## MODIFIED Requirements

### Requirement: Manutenção do Dropbox como opção configurável
O gateway do Dropbox SHALL permanecer disponível atrás da interface `StorageProvider` / `IStorageGateway` como opção alternativa ao Google Drive para seleção futura na tela de Configurações.

#### Scenario: Provedor Dropbox preservado sem bloquear fluxo principal
- **WHEN** `StorageContainer` lista os provedores disponíveis
- **THEN** mantém `dropbox` registrado como opção selecionável enquanto o fluxo principal utiliza Google Drive
