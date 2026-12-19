## ADDED Requirements

### Requirement: API Rust Axum em arquitetura limpa
O backend SHALL ser o crate `apps/api` (Axum) com módulos `domain`, `application`, `infrastructure`, `presentation` e `di`. `domain` MUST NOT depender de `axum`, `mongodb` nem de I/O. `di` SHALL montar o `AppState` e injetá-lo via Axum `State`. Todo identificador SHALL estar em inglês.

#### Scenario: Domínio sem framework
- **WHEN** o `Cargo.toml` e os `use` de `domain` são verificados
- **THEN** `domain` não referencia `axum`, `mongodb` nem `tokio::fs`.

### Requirement: Contrato `/api/*` preservado
A API SHALL expor sob `/api` os mesmos grupos de rota do app Next.js: `auth` (`login`, `logout`, `mode`, `session`), `choir`, `files/:key`, `import`, `notices`, `presentations`, `songs` (`:id` e `:id/files`), `storage` (`folder`, `list`, `providers`, `usage`, `download`) e `trash/purge`. Corpo, status e cabeçalhos de cada rota MUST permanecer compatíveis com os clientes HTTP atuais. As rotas de Google Drive e Dropbox MUST NOT ser portadas e SHALL responder como desativadas.

#### Scenario: Contrato de listagem
- **WHEN** um cliente autenticado chama `GET /api/songs`
- **THEN** a resposta tem o mesmo formato JSON da rota Next.js atual.

#### Scenario: Provedor desativado
- **WHEN** um cliente chama uma rota de Google Drive ou Dropbox
- **THEN** a API responde que o recurso está desativado, sem chamar serviço externo.

### Requirement: Arquivos por GridFS com `Range`
`GET /api/files/:key` SHALL servir o arquivo do GridFS atrás da interface `IFileStore`, com os cabeçalhos `Content-Type`, `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store` e `Accept-Ranges: bytes`. A API SHALL responder `206` para `Range` válido e `416` para `Range` insatisfazível.

#### Scenario: Trecho de áudio
- **WHEN** o corista pede um arquivo ativo com `Range: bytes=0-99`
- **THEN** a API responde `206` com 100 bytes e `Content-Range: bytes 0-99/<size>`.

#### Scenario: Range insatisfazível
- **WHEN** o cliente pede `Range: bytes=999999999-` em arquivo menor
- **THEN** a API responde `416`.

#### Scenario: Arquivo bloqueado e arquivo inexistente
- **WHEN** o corista pede um arquivo inativo e depois uma chave inexistente
- **THEN** as duas respostas são `401` com o mesmo corpo.

### Requirement: Acesso a Arquivo por Papel
A chave de arquivo SHALL ter 24 caracteres hexadecimais. O regente lê qualquer arquivo. O corista lê só arquivos ativos de músicas ativas. Chave bloqueada e chave inexistente MUST dar a mesma resposta `401`.

#### Scenario: Chave malformada
- **WHEN** o cliente pede `/api/files/abc`
- **THEN** a API responde `401` com o mesmo corpo da chave inexistente.

### Requirement: Persistência MongoDB por interfaces
A camada `application` SHALL acessar dados só por traits de repositório e `IFileStore`. A implementação MongoDB SHALL ficar em `infrastructure`. O armazenamento de arquivo SHALL poder ser trocado sem mudar `application` nem `domain`.

#### Scenario: Troca de storage em teste
- **WHEN** um teste de use case injeta um `IFileStore` em memória
- **THEN** o use case roda sem MongoDB.

### Requirement: Erros HTTP padronizados
A API SHALL responder `401` para sessão ausente ou expirada, `403` para papel insuficiente, `400` para corpo inválido e `500` sem vazar detalhe interno.

#### Scenario: JSON inválido
- **WHEN** o cliente envia corpo que não é JSON em `POST /api/auth/login`
- **THEN** a API responde `400` com `{"error": "Invalid JSON payload"}`.
