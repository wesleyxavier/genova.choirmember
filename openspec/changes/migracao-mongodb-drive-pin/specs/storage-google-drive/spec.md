## MODIFIED Requirements

### Requirement: Integração Google Drive via StorageProvider sem Playground
O gateway do Google Drive SHALL operar atrás da interface `StorageProvider` / `IStorageGateway` usando OAuth2 (`GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID`) sem depender de OAuth Playground, suportando fake em disco para desenvolvimento/E2E.

#### Scenario: Renovação de access_token em memória
- **WHEN** o gateway do Google Drive realiza leitura, listagem ou upload
- **THEN** troca `GOOGLE_DRIVE_REFRESH_TOKEN` por `access_token` em memória usando `fetch` nativo sem expor credenciais no navegador

#### Scenario: Troca de provedor via StorageProvider
- **WHEN** a aplicação resolve o provedor de storage no servidor
- **THEN** instancia o gateway configurado (Google Drive, Dropbox ou Fake em disco em modo de teste) pela mesma interface `IStorageGateway`
