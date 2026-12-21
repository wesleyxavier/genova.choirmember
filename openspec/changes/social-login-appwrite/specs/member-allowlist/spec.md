## ADDED Requirements

### Requirement: Persistência e Normalização da Allowlist de Membros
O sistema SHALL manter uma allowlist atrás do port `MemberRepository` (`Memory`, `Mongo` e `Postgres` via `CATALOG_STORE`). Cada `Member` SHALL ter `id`, `choir_id`, `email` normalizado e único por `choir_id`, `role` (`conductor` ou `chorister`), `display_name` opcional, `created_at` e `updated_at`. No PostgreSQL, `members` SHALL ter RLS habilitado sem policies para `anon`/`authenticated`.

#### Scenario: Normalização e unicidade de e-mail
- **WHEN** o regente adiciona `"  Maria.Silva@Gmail.COM  "` e depois tenta adicionar `"maria.silva@gmail.com"` no mesmo coral
- **THEN** o primeiro registro é salvo com e-mail `"maria.silva@gmail.com"` e a segunda tentativa falha com `409 Conflict`.

### Requirement: Autorização Exclusiva do Regente na API de Membros
Os endpoints `GET /api/members`, `POST /api/members`, `PATCH /api/members/{id}` e `DELETE /api/members/{id}` SHALL exigir sessão válida (`401` sem sessão) e `mode == conductor` (`403` para coralista ou regente em modo coralista), respeitando `origin_guard` nas operações mutáveis.

#### Scenario: Coralista tenta listar ou alterar membros
- **WHEN** uma sessão com `mode: "chorister"` chama `GET /api/members` ou `POST /api/members`
- **THEN** a API responde `403`.

#### Scenario: Regente lista membros
- **WHEN** uma sessão com `mode: "conductor"` chama `GET /api/members`
- **THEN** a API responde `200` com a lista de membros ordenada por papel (`conductor` primeiro) e e-mail, indicando quais registros correspondem ao bootstrap `REGENTE_EMAIL` (`isBootstrap: true` quando aplicável).

### Requirement: Validação e Criação de Membro Autorizado
`POST /api/members` SHALL aceitar `{ email, role }` (`role` deve ser `"conductor"` ou `"chorister"`), validar formato básico de e-mail (até `254` caracteres, sem espaços, contendo `@` e domínio), normalizar o e-mail e retornar `201` com o registro criado.

#### Scenario: Criação válida de coralista
- **WHEN** o regente envia `POST /api/members` com `{ "email": "joao@gmail.com", "role": "chorister" }`
- **THEN** a API responde `201` com o membro criado e `role: "chorister"`.

#### Scenario: E-mail inválido ou papel desconhecido
- **WHEN** o regente envia `POST /api/members` com `{ "email": "invalido", "role": "admin" }`
- **THEN** a API responde `400` sem persistir registro.

### Requirement: Proteção contra Remoção ou Rebaixamento do Último Regente
O sistema SHALL impedir que o último regente ativo do coral seja removido (`DELETE /api/members/{id}`) ou rebaixado para `chorister` (`PATCH /api/members/{id}`), retornando `409 Conflict` com código `LAST_CONDUCTOR`. A contagem de regentes SHALL considerar os membros persistidos com `role == conductor` mais o `REGENTE_EMAIL` de bootstrap (quando configurado e ainda não duplicado na lista). O registro que representa o `REGENTE_EMAIL` não pode ter seu acesso efetivo de bootstrap revogado pela API.

#### Scenario: Tentativa de rebaixar o único regente
- **WHEN** existe apenas um regente cadastrado (e nenhum `REGENTE_EMAIL` distinto configurado) e o regente envia `PATCH /api/members/{id}` com `{ "role": "chorister" }`
- **THEN** a API responde `409` com `{ code: "LAST_CONDUCTOR", error: "Cannot demote the last conductor" }` e mantém o papel `conductor`.

#### Scenario: Tentativa de remover o único regente
- **WHEN** existe apenas um regente efetivo e o regente envia `DELETE /api/members/{id}`
- **THEN** a API responde `409` com `{ code: "LAST_CONDUCTOR", error: "Cannot remove the last conductor" }` e mantém o membro.

#### Scenario: Rebaixamento permitido quando há outro regente
- **WHEN** existem dois regentes ativos e o regente altera um deles para `chorister`
- **THEN** a API responde `200` com `role: "chorister"`.

### Requirement: Tela de Gestão Básica de Membros (`/gerenciar/membros`)
O frontend SHALL disponibilizar `/gerenciar/membros` (apenas em modo `conductor` a partir de `/gerenciar`) para listar, adicionar e-mail com papel, alterar papel e remover via `ConfirmDialogHost` (nunca `window.confirm`/`alert`/`prompt`). As leituras de `GET /api/members` SHALL ser sempre **sem cache** (`cache: "no-store"`, sem snapshot no IndexedDB) e reutilizar o tratamento de `401` de `unauthorized.ts`. Textos visíveis SHALL usar i18n (`pt-BR`, `en-US`, `es-ES`).

#### Scenario: Adicionar e remover membro pela interface
- **WHEN** o regente abre `/gerenciar/membros`, adiciona `ana@gmail.com` como `Coralista` e depois clica em `Remover` confirmando no modal `ConfirmDialogHost`
- **THEN** o membro aparece na lista após a criação e desaparece após a confirmação de remoção.

#### Scenario: Bloqueio visual e de servidor do último regente
- **WHEN** a tela exibe o único regente efetivo do coral
- **THEN** os controles de rebaixar ou remover exibem estado protegido/erro claro se acionados e o servidor preserva `LAST_CONDUCTOR`.
