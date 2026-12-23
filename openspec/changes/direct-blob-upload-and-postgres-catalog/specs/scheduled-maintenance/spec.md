## ADDED Requirements

### Requirement: Autenticação das rotas do cron
As rotas do cron SHALL exigir `Authorization: Bearer <CRON_SECRET>`, comparado em tempo constante, sem cookie de sessão. Sem segredo válido, a API SHALL responder 401 e MUST NOT executar nenhuma ação. Se `CRON_SECRET` não estiver configurado, as rotas SHALL responder 503.

#### Scenario: Segredo inválido
- **WHEN** a rota é chamada com segredo errado
- **THEN** a API responde 401 e nada é gravado

#### Scenario: Segredo não configurado
- **WHEN** `CRON_SECRET` está ausente na configuração
- **THEN** as rotas respondem 503

### Requirement: Rota A grava a última execução
A rota A SHALL gravar em `cron_runs`, no PostgreSQL, a data e hora UTC da última execução do cron e SHALL responder com esse valor.

#### Scenario: Execução válida
- **WHEN** o `pg_cron` chama a rota A com segredo válido
- **THEN** `cron_runs` recebe a data atual e a API responde 200

### Requirement: Rota B desativa o que venceu
A rota B SHALL apagar as sessões expiradas (MongoDB), apagar as músicas na lixeira há mais de 30 dias (`deleteAt` vencido) com seus registros de arquivo (PostgreSQL) e apagar os objetos correspondentes no bucket. Ela SHALL responder com as contagens e SHALL ser idempotente. Falha ao apagar um objeto MUST manter o registro para a próxima execução.

#### Scenario: Itens vencidos
- **WHEN** existem 3 sessões expiradas e 2 músicas vencidas na lixeira
- **THEN** a API apaga os 3 + 2 itens, apaga os objetos no bucket e responde as contagens

#### Scenario: Execução repetida
- **WHEN** a rota B roda duas vezes seguidas
- **THEN** a segunda execução não altera nada e responde contagens zeradas

#### Scenario: Falha no bucket
- **WHEN** o bucket falha ao apagar um objeto
- **THEN** o registro da música permanece e é reprocessado na próxima execução

### Requirement: Agendamento no Supabase
O agendamento SHALL usar `pg_cron` com `pg_net` para chamar as rotas A e B, versionado em migration ou script documentado, executando diariamente às **03:00 BRT (`0 6 * * *` UTC)** com `CRON_SECRET` e URL da API armazenados no `supabase_vault` (`vault.decrypted_secrets`).

#### Scenario: Agendamento criado
- **WHEN** as migrations de produção rodam
- **THEN** existe um job do `pg_cron` que chama a rota A e depois a rota B
