## ADDED Requirements

### Requirement: Autenticação do Regente por PIN via iron-session
O sistema SHALL validar o PIN do regente no servidor usando `REGENTE_PIN` e `crypto.timingSafeEqual`, emitindo cookie `httpOnly`, `Secure` (produção), `SameSite=Lax` com validade de 7 dias via `iron-session` e `SESSION_SECRET`.

#### Scenario: Login válido do regente
- **WHEN** o cliente envia `POST /api/auth/pin` com o PIN correspondente a `REGENTE_PIN`
- **THEN** o servidor retorna `200` com `{ ok: true }` e define o cookie de sessão `iron-session`

#### Scenario: PIN inválido e bloqueio por IP no MongoDB
- **WHEN** um IP envia 5 tentativas incorretas consecutivas em `POST /api/auth/pin`
- **THEN** o servidor registra o contador na coleção `rateLimits` com índice TTL de 1 minuto e retorna `429 Too Many Requests` nas tentativas seguintes até expirar

#### Scenario: Proteção server-side de rotas de escrita
- **WHEN** uma requisição sem sessão válida de regente chama qualquer rota de escrita, importação ou limpeza (`POST /api/songs`, `DELETE /api/songs/[id]`, `POST /api/presentations`, `POST /api/notices`, `POST /api/trash/purge`)
- **THEN** o helper `requireConductorSession()` em `apps/web/src/lib/auth/regente.ts` bloqueia e retorna `401 Unauthorized`

#### Scenario: Consulta e encerramento de sessão
- **WHEN** o cliente chama `GET /api/auth/pin` ou `POST /api/auth/logout`
- **THEN** `GET` retorna `{ isConductor: boolean }` conforme o cookie e `POST /api/auth/logout` destrói o cookie de sessão
