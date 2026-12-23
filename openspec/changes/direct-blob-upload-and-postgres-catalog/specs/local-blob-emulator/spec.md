## ADDED Requirements

### Requirement: Emulador do Blob em Node.js + Express
O repositório SHALL ter um emulador do Vercel Blob em Node.js + Express (`apps/blob-emulator/`) que implementa as mesmas rotas usadas pelo `BlobFileStore` (emitir credencial, enviar, ler com `Range`, `stat`, apagar), gravando em disco local. A API SHALL usá-lo com `FILE_STORE=local`, apontando para o host local, sem token real.

#### Scenario: Upload local
- **WHEN** o regente envia um PDF em dev com `FILE_STORE=local`
- **THEN** o arquivo é gravado em disco pelo emulador e a API confirma o upload

#### Scenario: Leitura com Range
- **WHEN** o player pede `Range: bytes=0-99` ao emulador
- **THEN** o emulador responde 206 com 100 bytes e `Content-Range`

### Requirement: Mesmo contrato da produção
O emulador SHALL aplicar a mesma regra de expiração e de escopo de 1 arquivo da credencial, para que o front e a API não tenham código específico de dev.

#### Scenario: Credencial expirada no emulador
- **WHEN** o envio chega após a expiração
- **THEN** o emulador recusa como o bucket real

### Requirement: Ambiente local zerado e documentado
O `docker/compose.app.yml` SHALL subir PostgreSQL e MongoDB locais, e o README SHALL documentar como subir o emulador e rodar as migrations. O ambiente local MUST NOT depender de credenciais da Vercel ou do Supabase.

#### Scenario: Subida limpa
- **WHEN** o dev segue o README em uma máquina nova
- **THEN** API, emulador, Postgres e Mongo sobem sem nenhuma credencial externa
