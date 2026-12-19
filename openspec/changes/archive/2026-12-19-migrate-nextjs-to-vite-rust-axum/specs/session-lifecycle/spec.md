## ADDED Requirements

### Requirement: Sessão persistida no MongoDB
A API SHALL criar a sessão no login com `role`, `mode`, `email`, `client_mode` (`web` ou `pwa_standalone`), `device_id`, `created_at`, `last_activity_at` e `expires_at`. O cookie `coral_session` SHALL levar só um identificador opaco (`HttpOnly`, `SameSite=Lax`, `Secure` quando `APP_URL` for `https`, `Path=/`). A API SHALL guardar no MongoDB apenas `HMAC-SHA256(session_id, SESSION_SECRET)`.

#### Scenario: Login web
- **WHEN** o regente faz login com `client_mode=web`
- **THEN** a API grava a sessão no MongoDB e define o cookie `coral_session`.

#### Scenario: Banco vazado
- **WHEN** alguém lê a coleção de sessões
- **THEN** os valores guardados não servem como cookie `coral_session`.

#### Scenario: Valor de `client_mode` inválido
- **WHEN** o login envia `client_mode=other`
- **THEN** a API responde `400` e não cria sessão.

### Requirement: Segredo de sessão obrigatório e privado
A API SHALL falhar ao iniciar quando `SESSION_SECRET` estiver ausente ou tiver menos de 32 caracteres. O servidor MUST NOT enviar `SESSION_SECRET` ao cliente. O servidor SHALL tratar `client_mode` como declaração do cliente e MUST limitar o TTL pelo valor que aceita para cada modo.

#### Scenario: Segredo curto
- **WHEN** `SESSION_SECRET` tem 10 caracteres
- **THEN** a API não sobe e a mensagem nomeia `SESSION_SECRET`.

### Requirement: Uma sessão por aparelho
O cliente SHALL gerar um `device_id` (UUID v4) na primeira execução, guardá-lo no armazenamento local do navegador ou da PWA e enviá-lo no login. A API SHALL manter uma sessão ativa por par (conta, `device_id`) e permitir várias sessões por conta, uma por aparelho. Um novo login no mesmo `device_id` SHALL revogar a sessão anterior daquele aparelho. A API MUST validar o formato do `device_id` e MUST NOT usá-lo como prova de identidade, pois o cliente o declara.

#### Scenario: Dois aparelhos na mesma conta
- **WHEN** o regente entra no celular A e depois no celular B, com `device_id` diferentes
- **THEN** as duas sessões ficam ativas.

#### Scenario: Novo login no mesmo aparelho
- **WHEN** o regente faz login de novo no mesmo `device_id`
- **THEN** a sessão anterior desse aparelho é revogada e só a nova funciona.

#### Scenario: PWA e navegador no mesmo celular
- **WHEN** o regente entra no navegador e na PWA instalada do mesmo celular
- **THEN** as duas têm sessões separadas, pois o armazenamento local de cada uma gera seu próprio `device_id`.

#### Scenario: `device_id` inválido
- **WHEN** o login envia `device_id` que não é UUID v4
- **THEN** a API responde `400` e não cria sessão.

### Requirement: Teto de sessões por conta
A API SHALL limitar as sessões ativas por conta ao valor de `MAX_SESSIONS_PER_ACCOUNT` (padrão 20, definido no `.env`). Ao exceder, a API SHALL revogar a sessão mais antiga por `last_activity_at`. Um índice TTL no MongoDB SHALL remover sessões expiradas.

#### Scenario: Teto excedido
- **WHEN** a conta tem 20 sessões e um 21º aparelho faz login
- **THEN** a API revoga a sessão menos recente e cria a nova.

### Requirement: Expiração por inatividade na web
Para `client_mode=web`, a sessão SHALL permanecer válida enquanto o navegador estiver aberto e houver atividade do usuário em até 15 minutos. Com mais de 15 minutos desde `last_activity_at`, a API SHALL responder `401` e revogar a sessão.

#### Scenario: Atividade dentro de 15 minutos
- **WHEN** o usuário age 10 minutos após a última atividade
- **THEN** a API atualiza `last_activity_at` e a sessão segue válida.

#### Scenario: Inatividade acima de 15 minutos
- **WHEN** o usuário age 16 minutos após a última atividade
- **THEN** a API responde `401`, revoga a sessão e o app volta a `/entrar`.

### Requirement: Sessão de 30 dias na PWA instalada
Para `client_mode=pwa_standalone` (detectado por `display-mode: standalone`), a sessão SHALL ter `expires_at` de 30 dias após o login. Quando a ação do usuário ocorrer com 5 dias ou menos para `expires_at`, a API SHALL renovar `expires_at` para 30 dias a partir daquele momento. Sessão já expirada MUST NOT ser renovada.

#### Scenario: Renovação perto do fim
- **WHEN** faltam 4 dias para `expires_at` e o usuário age
- **THEN** a API define `expires_at` para 30 dias a partir de agora.

#### Scenario: Renovação repetida
- **WHEN** duas ações chegam em sequência com faltando 4 dias
- **THEN** a segunda não altera `expires_at` além do valor definido pela primeira.

#### Scenario: Sem renovação longe do fim
- **WHEN** faltam 20 dias para `expires_at` e o usuário age
- **THEN** a API mantém `expires_at`.

#### Scenario: Sessão expirada
- **WHEN** `expires_at` já passou
- **THEN** a API responde `401` e não renova.

### Requirement: Validação em Web Worker acionada por ação do usuário
O cliente SHALL ter `session.worker.ts` em `apps/web/src/infrastructure/workers/`. O worker SHALL ser acionado por ação do usuário, validar a sessão em thread separada e MUST NOT bloquear a thread da tela. O servidor SHALL ser a autoridade final de expiração e renovação.

#### Scenario: Ação do usuário
- **WHEN** o usuário clica ou digita na tela
- **THEN** a tela envia mensagem ao worker, o worker chama a API de sessão e a tela continua responsiva.

#### Scenario: Sem rede por mais de 2 horas
- **WHEN** a web fica mais de 2 horas sem conseguir validar a sessão
- **THEN** o app marca `pendingLogout`, bloqueia a tela e, ao voltar a rede, chama `POST /api/auth/logout` antes de abrir `/entrar`.

#### Scenario: Sem rede por menos de 2 horas
- **WHEN** a rede cai por 30 minutos e volta
- **THEN** o app não desloga por conta própria, e o servidor decide pela regra de 15 minutos.

#### Scenario: Worker detecta sessão expirada
- **WHEN** a API responde `401` à validação
- **THEN** o worker avisa a tela e o app redireciona para `/entrar`.

### Requirement: Cutover do cookie antigo
A API MUST NOT aceitar o cookie `choirmember_regente_session` do `iron-session`. Ao receber esse cookie sem `coral_session` válido, a API SHALL responder `401` e expirar o cookie antigo.

#### Scenario: Cookie antigo
- **WHEN** o cliente envia só `choirmember_regente_session`
- **THEN** a API responde `401` com `Set-Cookie` que expira `choirmember_regente_session`.

### Requirement: Logout revoga a sessão
`POST /api/auth/logout` SHALL remover a sessão do MongoDB e expirar o cookie `coral_session`.

#### Scenario: Logout
- **WHEN** o usuário autenticado chama `POST /api/auth/logout`
- **THEN** a sessão deixa de existir e a chamada seguinte a `/api/auth/session` responde não autenticado.
