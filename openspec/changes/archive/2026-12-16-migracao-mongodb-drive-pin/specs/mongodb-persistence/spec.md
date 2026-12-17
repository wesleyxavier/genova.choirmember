## ADDED Requirements

### Requirement: Persistência server-side no MongoDB Atlas
O sistema SHALL conectar ao MongoDB Atlas via `MONGODB_URI` (reaproveitando `MongoClient` em variável global), mantendo coleções `choirs`, `songs`, `presentations`, `notices`, `importJobs`, `driveConnections` e `rateLimits`, todas com `choirId`.

#### Scenario: Conexão global e índices
- **WHEN** o servidor Next.js (local ou em container Docker) inicia operações de banco
- **THEN** reutiliza o `MongoClient` global e garante índices em `{ choirId: 1 }` e índice TTL em `rateLimits.expiresAt`

#### Scenario: Leitura pública para coralistas sem rascunhos nem lixeira
- **WHEN** um coralista sem sessão de regente chama `GET /api/songs`, `GET /api/presentations` ou `GET /api/notices`
- **THEN** o servidor retorna apenas músicas ativas (sem `status: 'rascunho'` nem `deleteAt` preenchido) e apenas apresentações publicadas

#### Scenario: Bloqueio de título duplicado e limites de arquivo/recado
- **WHEN** o regente tenta cadastrar música com `titleNorm` já existente na Biblioteca, enviar áudio/PDF acima de 10 MB ou publicar recado acima de 200 caracteres
- **THEN** o servidor/cliente bloqueia a gravação com mensagem clara (`400`/`409`)

#### Scenario: Lixeira sem TTL automático e limpeza oportunista/manual
- **WHEN** o regente move uma música para a lixeira via `DELETE /api/songs/[id]`
- **THEN** o documento recebe `deleteAt` (+30 dias) mantendo seu `songId` e `order` em `presentations.songs` (oculto para o coralista); ao restaurar, retorna à posição original, e ao chamar `POST /api/trash/purge` apaga primeiro os arquivos no storage e depois o documento no MongoDB

#### Scenario: Naipes cadastráveis em choirs e vínculo em songs.assets
- **WHEN** `GET /api/choir` ou `POST /api/choir` (protegido por `requireConductorSession()`) é chamado
- **THEN** retorna ou atualiza `name`, `regenteName` e `voices` (`id`, `name`, `abbr`, `aliases`, `order`, `active`), começando com S, C, T, B, impedindo remoção física de naipe com arquivos vinculados

#### Scenario: Testes unitários e E2E isolados do Atlas
- **WHEN** a suíte Vitest ou Playwright executa testes
- **THEN** os testes usam mocks ou implementações fake em memória/disco sem depender de conexão real ao MongoDB Atlas
