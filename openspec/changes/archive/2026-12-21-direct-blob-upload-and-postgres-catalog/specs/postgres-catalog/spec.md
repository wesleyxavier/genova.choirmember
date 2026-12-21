## ADDED Requirements

### Requirement: Catálogo persistido em PostgreSQL
O catálogo (músicas, apresentações e registros de arquivo) SHALL ser persistido em PostgreSQL por adaptadores que implementam as portas já existentes da camada de aplicação. Os registros de arquivo MUST guardar apenas a `storageKey` e os metadados; os bytes ficam no bucket. Rascunho, notificações, sessões, rate limit e idempotência SHALL permanecer no MongoDB.

#### Scenario: Gravar música no Postgres
- **WHEN** o regente cria uma música
- **THEN** o registro é gravado no PostgreSQL e nenhuma coleção de catálogo é escrita no MongoDB

#### Scenario: Sessão continua no Mongo
- **WHEN** o regente entra com e-mail e PIN
- **THEN** a sessão é gravada no MongoDB

### Requirement: Migrations versionadas com SQLx
O esquema do PostgreSQL SHALL ser criado e evoluído somente por migrations do SQLx em `apps/api/migrations/`. A aplicação MUST NOT criar tabelas fora das migrations.

#### Scenario: Banco novo
- **WHEN** as migrations rodam em um banco vazio
- **THEN** todas as tabelas do catálogo e a tabela `cron_runs` existem

#### Scenario: Migration falha
- **WHEN** uma migration falha
- **THEN** o deploy não segue e o banco permanece na versão anterior

### Requirement: Conexão por session pooler em produção
Em produção, a API SHALL conectar ao Supabase pelo session pooler, usando `DATABASE_URL` definida só nas envs da Vercel. Em dev e testes, SHALL usar o PostgreSQL do `docker/compose.app.yml`.

#### Scenario: Produção
- **WHEN** a API sobe com `DATABASE_URL` do pooler
- **THEN** ela executa as consultas do catálogo sem erro de prepared statement

### Requirement: Seleção de adaptador por configuração
A API SHALL escolher o adaptador de catálogo (Postgres, Mongo ou memória) por variável de ambiente e MUST falhar na inicialização, com mensagem clara, se a configuração escolhida for inválida.

#### Scenario: Configuração inválida
- **WHEN** `CATALOG_STORE=postgres` e `DATABASE_URL` está ausente
- **THEN** a API não sobe e registra o motivo

### Requirement: Sem migração de dados
O sistema MUST NOT migrar dados do MongoDB para o PostgreSQL nem arquivos do GridFS para o Blob. O ambiente local SHALL começar zerado.

#### Scenario: Primeira subida local
- **WHEN** o dev sobe o `docker/compose.app.yml` e roda as migrations
- **THEN** o catálogo está vazio
