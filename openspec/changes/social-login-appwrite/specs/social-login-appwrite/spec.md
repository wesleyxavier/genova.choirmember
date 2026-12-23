## ADDED Requirements

### Requirement: Exposição de Configuração Pública do Login Social
O endpoint `GET /config.json` SHALL incluir o objeto `socialAuth` contendo `enabled` (booleano), `endpoint` (string ou `null`) e `projectId` (string ou `null`). A API SHALL expor `enabled: true` somente quando `APPWRITE_ENDPOINT` e `APPWRITE_PROJECT_ID` estiverem ambos configurados e não vazios. A resposta SHALL NOT conter segredos, API keys do Appwrite nem credenciais Google.

#### Scenario: Appwrite configurado
- **WHEN** `APPWRITE_ENDPOINT` e `APPWRITE_PROJECT_ID` estão definidos e o cliente chama `GET /config.json`
- **THEN** a API responde `200` com `socialAuth: { enabled: true, endpoint: "<url>", projectId: "<id>" }`.

#### Scenario: Appwrite não configurado
- **WHEN** `APPWRITE_ENDPOINT` ou `APPWRITE_PROJECT_ID` está ausente ou vazio e o cliente chama `GET /config.json`
- **THEN** a API responde `200` com `socialAuth: { enabled: false, endpoint: null, projectId: null }`.

### Requirement: Troca de JWT Appwrite por Sessão `coral_session`
O endpoint `POST /api/auth/social` SHALL aceitar `{ jwt, client_mode, device_id }` (sem campos desconhecidos), validar o `jwt` via Appwrite (`GET {endpoint}/account`), exigir `emailVerification == true`, normalizar o e-mail e emitir `coral_session` (`HttpOnly; SameSite=Lax`, `Secure` em HTTPS) conforme o papel na allowlist ou `REGENTE_EMAIL`. A rota SHALL respeitar `origin_guard`.

#### Scenario: Login Google bem-sucedido para membro autorizado
- **WHEN** um usuário com conta Google verificada e cadastrada na allowlist com papel `chorister` envia `POST /api/auth/social` com `jwt` válido, `client_mode: "web"` e `device_id` UUID v4
- **THEN** a API responde `200` com `{ authenticated: true, role: "chorister", mode: "chorister", expiresAt: "<rfc3339>" }` e header `Set-Cookie: coral_session=...`.

#### Scenario: Login Google bem-sucedido para e-mail de bootstrap do regente
- **WHEN** o usuário com e-mail igual a `REGENTE_EMAIL` (case-insensitive) envia `POST /api/auth/social` com `jwt` válido e verificado, mesmo sem registro prévio na tabela `members`
- **THEN** a API responde `200` com `{ authenticated: true, role: "conductor", mode: "conductor", expiresAt: "<rfc3339>" }` e emite `coral_session`.

#### Scenario: Payload inválido ou campos desconhecidos
- **WHEN** o cliente envia `POST /api/auth/social` com `jwt` vazio, `client_mode` inválido, `device_id` que não é UUID v4 ou campo desconhecido
- **THEN** a API responde `400` sem chamar o Appwrite e sem emitir cookie.

#### Scenario: Requisição sem login social configurado
- **WHEN** o cliente envia `POST /api/auth/social` enquanto `APPWRITE_ENDPOINT` ou `APPWRITE_PROJECT_ID` não está configurado
- **THEN** a API responde `503` com erro claro de login social indisponível.

### Requirement: Bloqueio de Conta Google Não Convidada ou Não Verificada
A API SHALL negar emissão de `coral_session` com status `403` quando o e-mail retornado pelo Appwrite não existir na allowlist nem corresponder a `REGENTE_EMAIL`, ou quando `emailVerification` for `false`. A resposta para não convidado SHALL incluir o e-mail normalizado e a mensagem de acesso não liberado para orientação ao coralista.

#### Scenario: Conta Google sem convite na allowlist
- **WHEN** um usuário autenticado no Google com `visitante@gmail.com` envia um `jwt` válido para `POST /api/auth/social` e o e-mail não está na allowlist nem é `REGENTE_EMAIL`
- **THEN** a API responde `403` com `{ error: "Acesso não liberado. Peça ao regente para convidar visitante@gmail.com", email: "visitante@gmail.com", code: "MEMBER_NOT_ALLOWED" }` e não emite cookie `coral_session`.

#### Scenario: E-mail não verificado pelo provedor
- **WHEN** o Appwrite retorna `emailVerification: false` para o JWT enviado
- **THEN** a API responde `403` com código `EMAIL_NOT_VERIFIED` e não emite cookie `coral_session`.

### Requirement: Tratamento de Falha ou JWT Inválido do Appwrite
A API SHALL validar o JWT com timeout configurado (`APPWRITE_VERIFY_TIMEOUT_SECS`, padrão `5` segundos). Se o Appwrite rejeitar o JWT (`401`), a API SHALL responder `401` sem criar sessão. Se o Appwrite estiver indisponível, exceder o timeout ou retornar erro `5xx`, a API SHALL responder `502` sem vazar tokens, headers ou stack traces.

#### Scenario: JWT expirado ou adulterado
- **WHEN** o Appwrite responde `401` ao validar o JWT
- **THEN** a API responde `401` com `{ error: "Invalid or expired social session" }` e não emite cookie.

#### Scenario: Appwrite indisponível ou timeout
- **WHEN** a chamada ao Appwrite falha por rede, timeout ou status `5xx`
- **THEN** a API responde `502` com `{ error: "Social authentication provider unavailable" }` e não emite cookie.

### Requirement: Fluxo Frontend de Login Google e Callback OAuth
Em `/entrar`, com `socialAuth.enabled: true`, o app SHALL exibir `"Entrar com Google"` acima do formulário de e-mail/PIN e iniciar `account.createOAuth2Token` (compatível com Safari/iOS PWA). Em `/entrar/callback`, o app SHALL ler e limpar `userId`/`secret` da URL, criar sessão temporária e JWT no Appwrite, chamar `POST /api/auth/social`, encerrar a sessão Appwrite (best-effort) e navegar para `next` ou `/`.

#### Scenario: Botão visível com Appwrite habilitado e fallback preservado
- **WHEN** `GET /config.json` retorna `socialAuth.enabled: true` e o usuário abre `/entrar`
- **THEN** a tela exibe o botão `"Entrar com Google"` e mantém o formulário de e-mail e PIN funcional.

#### Scenario: Botão oculto quando Appwrite está desabilitado
- **WHEN** `GET /config.json` retorna `socialAuth.enabled: false` e o usuário abre `/entrar`
- **THEN** a tela exibe apenas o formulário de e-mail e PIN, sem erro visual.

#### Scenario: Callback com conta não convidada
- **WHEN** o usuário retorna em `/entrar/callback` e `POST /api/auth/social` responde `403` com `code: "MEMBER_NOT_ALLOWED"`
- **THEN** o frontend limpa a sessão temporária no Appwrite (best-effort), redireciona ou exibe aviso claro com o e-mail retornado e oferece ação para tentar outra conta.

### Requirement: Coexistência com Login por E-mail e PIN
O endpoint `POST /api/auth/login` SHALL continuar operacional e inalterado após a introdução do login social, mantendo o rate limit, verificação em tempo constante e política de expiração de `coral_session`.

#### Scenario: Login por e-mail e PIN continua funcionando
- **WHEN** um usuário envia credenciais válidas para `POST /api/auth/login` mesmo com `socialAuth.enabled: true`
- **THEN** a API responde `200` com `coral_session` normalmente.

### Requirement: Reautenticação Google no `PinModal` em Sessão Expirada (`401`)
Quando uma requisição retornar `401` e abrir o `PinModal` (via `OPEN_PIN_MODAL_EVENT` / `unauthorized.ts`), se `socialAuth.enabled` for `true`, o modal SHALL exibir o botão `"Entrar com Google"` acima do formulário de e-mail e PIN para permitir reautenticação sem exigir PIN. Quando `socialAuth.enabled` for `false`, o modal SHALL exibir apenas e-mail e PIN.

#### Scenario: `PinModal` com Appwrite habilitado
- **WHEN** a sessão expira (`401`), o `PinModal` abre e `socialAuth.enabled` é `true`
- **THEN** o modal exibe `"Entrar com Google"` e mantém o formulário de e-mail e PIN funcional; ao clicar em Google, inicia `createOAuth2Token` preservando a rota atual em `sessionStorage`.

#### Scenario: `PinModal` com Appwrite desabilitado
- **WHEN** o `PinModal` abre e `socialAuth.enabled` é `false`
- **THEN** o modal exibe apenas e-mail e PIN, sem botão Google.

### Requirement: Ping de Keepalive do Appwrite a Cada 4 Dias no Heartbeat
Com `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID` e `APPWRITE_KEEPALIVE_API_KEY` definidos, `POST /api/cron/heartbeat` SHALL consultar `cron_runs` (`appwrite_keepalive`) e chamar `GET {endpoint}/users` (limite `1`) somente se ausente ou com `>= 96h`. Em sucesso, SHALL atualizar `appwrite_keepalive`. Em falha, SHALL NOT atualizar o timestamp, SHALL retornar `200` e SHALL NOT vazar a chave.

#### Scenario: Keepalive executado após 4 dias ou na primeira vez
- **WHEN** `POST /api/cron/heartbeat` é chamado com `CRON_SECRET` válido, Appwrite keepalive configurado e `appwrite_keepalive` está ausente ou com `>= 4` dias
- **THEN** a API executa o ping no Appwrite, grava `appwrite_keepalive` em `cron_runs` e responde `200` com `{ lastRunAt: "<iso>", appwritePing: { status: "ok" } }`.

#### Scenario: Keepalive pulado quando último ping OK tem menos de 4 dias
- **WHEN** `POST /api/cron/heartbeat` é chamado com Appwrite keepalive configurado e `appwrite_keepalive` ocorreu há menos de `96h`
- **THEN** a API não chama o Appwrite, grava apenas `maintenance` em `cron_runs` e responde `200` com `{ lastRunAt: "<iso>", appwritePing: { status: "skipped" } }`.

#### Scenario: Keepalive omitido quando API Key não configurada
- **WHEN** `POST /api/cron/heartbeat` é chamado sem `APPWRITE_KEEPALIVE_API_KEY` (ou sem Appwrite configurado)
- **THEN** a API grava `maintenance` em `cron_runs` normalmente e responde `200` com `{ lastRunAt: "<iso>", appwritePing: { status: "skipped" } }`.

#### Scenario: Falha ou timeout do Appwrite no heartbeat (retry no próximo dia)
- **WHEN** o ping é devido (`>= 4` dias) e a chamada ao Appwrite falha ou excede o timeout
- **THEN** a API não atualiza `appwrite_keepalive` em `cron_runs`, mantém `maintenance` gravado e responde `200` com `{ lastRunAt: "<iso>", appwritePing: { status: "error" } }` sem expor a API Key.
