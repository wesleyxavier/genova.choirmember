## UC-01: Login Social Google com Membro Autorizado

**Ator:** Coralista ou Regente com conta Google cadastrada na allowlist (ou igual a `REGENTE_EMAIL`)
**Tipo:** `Frontend + Backend`
**Pré-condição:** `APPWRITE_ENDPOINT` e `APPWRITE_PROJECT_ID` configurados; `GET /config.json` retorna `socialAuth.enabled: true`.

### Fluxo Principal
1. Usuário acessa `/entrar` e vê o botão `"Entrar com Google"` acima do formulário de e-mail e PIN.
2. Usuário clica em `"Entrar com Google"`.
3. Frontend chama `account.createOAuth2Token` do Appwrite Web SDK com URL de sucesso `/entrar/callback` e falha `/entrar?socialError=oauth` (compatível com Safari ITP / iOS PWA).
4. Após consentimento no Google, o navegador retorna para `/entrar/callback?userId=...&secret=...`.
5. Frontend extrai `userId` e `secret`, remove esses parâmetros da barra de endereço (`history.replaceState`), executa `account.createSession` + `account.createJWT()` no Appwrite e envia `POST /api/auth/social` com `{ jwt, client_mode, device_id }`.
6. API valida o `jwt` no Appwrite (`GET {endpoint}/account`), confirma `emailVerification == true`, normaliza o e-mail e resolve o papel (`conductor` ou `chorister`) via allowlist ou `REGENTE_EMAIL`.
7. API cria a sessão `coral_session` no MongoDB, responde `200` com `Set-Cookie` e `{ authenticated: true, role, mode, expiresAt }`.
8. Frontend atualiza o estado de sessão e redireciona para `next` (se seguro) ou `/`.

### Fluxos Alternativos
- **6a.** E-mail existe na allowlist e `display_name` do registro está vazio/diferente → API atualiza `display_name` com o nome vindo do Appwrite (best-effort, não bloqueia login).
- **6b.** E-mail corresponde a `REGENTE_EMAIL` e não está na tabela `members` → API autoriza como `conductor` (bootstrap).
- **3a.** Usuário cancela o consentimento no Google → Appwrite redireciona para `/entrar?socialError=oauth` e a tela exibe mensagem de cancelamento/erro com opção de tentar novamente.

### Cenários de Teste — Backend Unit
- **Given** `SocialAuthService` com `FakeSocialAuthVerifier` retornando e-mail `"  Regente@Coral.COM "` verificado e `FakeMemberRepository` contendo `regente@coral.com` como `conductor`
  **When** `login_social` é executado
  **Then** retorna `role: Conductor`, cria sessão no `SessionService` e devolve `session_id`.
- **Given** `REGENTE_EMAIL` configurado como `dono@coral.com` e allowlist vazia
  **When** `login_social` recebe JWT verificado de `DONO@CORAL.COM`
  **Then** retorna `role: Conductor` pelo bootstrap.

### Cenários de Teste — Backend Funcional
- **Given** servidor Axum de teste com `SocialAuthVerifier` falso configurado e membro `maria@gmail.com` (`chorister`) na allowlist
  **When** `POST /api/auth/social` é chamado com `Origin` permitida, `{ jwt: "ok", client_mode: "web", device_id: "<uuid-v4>" }`
  **Then** responde `200`, `role: "chorister"`, `mode: "chorister"` e header `Set-Cookie: coral_session=...`.
- **Given** `POST /api/auth/social` sem header `Origin`/`Referer` permitido
  **When** a requisição chega ao `origin_guard`
  **Then** responde `403` sem acionar o Appwrite.

### Cenários de Teste — Backend Integração
- **Given** PostgreSQL (Testcontainers `postgres:17-alpine`) com migration `0002_members_allowlist.sql` e MongoDB (Testcontainers `mongo:7`) ativos
  **When** `POST /api/auth/social` autentica membro gravado no Postgres
  **Then** sessão é persistida no MongoDB e `display_name` é atualizado no Postgres.

### Cenários de Teste — Frontend Unit
- **Given** `config.json` falso com `socialAuth.enabled: true`
  **When** `LoginPage` renderiza
  **Then** exibe botão `"Entrar com Google"` e mantém inputs de e-mail e PIN visíveis.
- **Given** `SocialCallbackPage` montada com `createJWT()` resolvendo `"jwt-123"` e `postSocialLogin` respondendo `200` (`chorister`)
  **When** o efeito de callback executa
  **Then** chama `setSessionAuthenticated("chorister", "chorister")` e navega para rota segura.

### Cenários de Teste — Frontend E2E
- **Given** Playwright com interceptação mockada do OAuth Appwrite/callback e API real em ambiente de teste
  **When** usuário acessa `/entrar/callback` após login social simulado de membro autorizado
  **Then** cookie `coral_session` é emitido e usuário cai no Início autenticado com papel correspondente.

---

## UC-02: Bloqueio de E-mail Google Não Convidado ou Não Verificado

**Ator:** Usuário com conta Google válida mas fora da allowlist (ou não verificada)
**Tipo:** `Frontend + Backend`
**Pré-condição:** `socialAuth.enabled: true`; e-mail não está na allowlist nem corresponde a `REGENTE_EMAIL`.

### Fluxo Principal
1. Usuário conclui consentimento Google e retorna em `/entrar/callback`.
2. Frontend obtém JWT do Appwrite e chama `POST /api/auth/social`.
3. API valida JWT no Appwrite, não encontra o e-mail na allowlist e confirma que não é `REGENTE_EMAIL`.
4. API responde `403` com `{ code: "MEMBER_NOT_ALLOWED", email, error }`, sem emitir `coral_session`.
5. Frontend encerra sessão temporária do Appwrite (`account.deleteSession("current")`, best-effort) e exibe a mensagem `"Acesso não liberado. Peça ao regente para convidar <email>"` com botão para voltar e usar outra conta.

### Fluxos Alternativos
- **3a.** Appwrite retorna `emailVerification: false` → API responde `403` com `code: "EMAIL_NOT_VERIFIED"` e frontend exibe mensagem de e-mail não verificado.

### Cenários de Teste — Backend Unit
- **Given** `FakeSocialAuthVerifier` retornando `visitante@gmail.com` (`email_verified: true`) e allowlist sem esse e-mail
  **When** `login_social` executa
  **Then** retorna `SocialLoginError::NotAllowed { email: "visitante@gmail.com" }`.
- **Given** `FakeSocialAuthVerifier` retornando `email_verified: false`
  **When** `login_social` executa
  **Then** retorna `SocialLoginError::EmailNotVerified`.

### Cenários de Teste — Backend Funcional
- **Given** allowlist sem `visitante@gmail.com`
  **When** `POST /api/auth/social` envia JWT válido de `visitante@gmail.com`
  **Then** responde `403`, sem `Set-Cookie`, com `code: "MEMBER_NOT_ALLOWED"` e `email: "visitante@gmail.com"`.

### Cenários de Teste — Backend Integração
- **Given** bancos Postgres e Mongo reais vazios (sem `visitante@gmail.com`)
  **When** `POST /api/auth/social` é executado
  **Then** nenhuma sessão é criada no MongoDB e resposta é `403`.

### Cenários de Teste — Frontend Unit
- **Given** `postSocialLogin` respondendo `403` com `MEMBER_NOT_ALLOWED` e `email: "visitante@gmail.com"`
  **When** `SocialCallbackPage` processa o erro
  **Then** chama `deleteCurrentSession` (best-effort) e exibe o texto contendo `visitante@gmail.com` e botão para voltar ao login.

### Cenários de Teste — Frontend E2E
- **Given** usuário não convidado acessa `/entrar/callback` com JWT mockado
  **When** API nega com `403`
  **Then** tela exibe aviso de acesso não liberado com o e-mail e usuário permanece sem acesso a `/` ou `/repertorio`.

---

## UC-03: Falha, Timeout ou JWT Inválido do Appwrite

**Ator:** Sistema / Usuário tentando login social
**Tipo:** `Frontend + Backend`
**Pré-condição:** `socialAuth.enabled: true`.

### Fluxo Principal
1. Frontend envia `POST /api/auth/social` com JWT expirado/adulterado ou durante indisponibilidade do Appwrite.
2. API aplica timeout (`APPWRITE_VERIFY_TIMEOUT_SECS`, padrão `5s`).
3. Se Appwrite retornar `401`, API responde `401` (`Invalid or expired social session`).
4. Se Appwrite falhar por rede, timeout ou `5xx`, API responde `502` (`Social authentication provider unavailable`), sem logar o JWT bruto.
5. Frontend exibe erro amigável e mantém opção de tentar novamente ou usar e-mail e PIN.

### Fluxos Alternativos
- **1a.** Payload malformado (`jwt` vazio, `device_id` inválido, campo extra) → API responde `400` sem chamar Appwrite.

### Cenários de Teste — Backend Unit
- **Given** `FakeSocialAuthVerifier` retornando `InvalidJwt`
  **When** `login_social` executa
  **Then** retorna `SocialLoginError::InvalidJwt`.
- **Given** `FakeSocialAuthVerifier` retornando `ProviderUnavailable`
  **When** `login_social` executa
  **Then** retorna `SocialLoginError::ProviderUnavailable`.

### Cenários de Teste — Backend Funcional
- **Given** verificador falso retorna `InvalidJwt` / `ProviderUnavailable`
  **When** `POST /api/auth/social` é chamado
  **Then** responde `401` / `502` respectivamente, sem `Set-Cookie`.

### Cenários de Teste — Backend Integração
- **Given** `AppwriteAuthVerifier` apontando para servidor HTTP local de teste que retorna `401`, `500` ou atrasa além do timeout
  **When** `verify_jwt` executa
  **Then** mapeia para `InvalidJwt` (`401`) ou `ProviderUnavailable` (`500`/timeout) sem panics nem vazamento do token.

### Cenários de Teste — Frontend Unit
- **Given** `postSocialLogin` respondendo `502`
  **When** `SocialCallbackPage` processa a resposta
  **Then** exibe erro de provedor indisponível e link para `/entrar`.

### Cenários de Teste — Frontend E2E
- **Given** callback social recebe `502` da API
  **When** tela carrega
  **Then** usuário vê mensagem amigável e consegue retornar a `/entrar` para usar e-mail e PIN.

---

## UC-04: Coexistência com Login E-mail/PIN e Degradação Graciosa

**Ator:** Coralista ou Regente
**Tipo:** `Frontend + Backend`
**Pré-condição:** Qualquer estado de configuração do Appwrite.

### Fluxo Principal
1. Sem `APPWRITE_ENDPOINT` ou `APPWRITE_PROJECT_ID`, `GET /config.json` retorna `socialAuth: { enabled: false, endpoint: null, projectId: null }`.
2. `/entrar` oculta o botão `"Entrar com Google"` e exibe apenas e-mail e PIN.
3. Mesmo com `socialAuth.enabled: true`, `POST /api/auth/login` segue funcionando com rate limit e verificação em tempo constante.

### Fluxos Alternativos
- **1a.** Chamada direta a `POST /api/auth/social` com Appwrite desconfigurado → API responde `503`.

### Cenários de Teste — Backend Unit
- **Given** lookup de env sem `APPWRITE_ENDPOINT` ou `APPWRITE_PROJECT_ID`
  **When** `Config::from_lookup` executa
  **Then** `appwrite` é `None` e servidor inicializa normalmente sem erro.

### Cenários de Teste — Backend Funcional
- **Given** `Config` sem Appwrite
  **When** cliente chama `GET /config.json` e `POST /api/auth/social`
  **Then** `/config.json` responde `200` com `socialAuth.enabled: false` e `/api/auth/social` responde `503`.
- **Given** `Config` com Appwrite habilitado
  **When** cliente chama `POST /api/auth/login` com credenciais válidas
  **Then** responde `200` com `coral_session`.

### Cenários de Teste — Backend Integração
- **Given** app rodando em modo local sem Appwrite
  **When** suíte existente de auth roda contra MongoDB real
  **Then** todos os testes de login e-mail + PIN permanecem verdes.

### Cenários de Teste — Frontend Unit
- **Given** `config.json` com `socialAuth.enabled: false`
  **When** `LoginPage` renderiza
  **Then** botão Google não aparece no DOM e formulário e-mail + PIN funciona.

### Cenários de Teste — Frontend E2E
- **Given** ambiente E2E sem Appwrite
  **When** usuário acessa `/entrar` e entra com e-mail + PIN
  **Then** botão Google está oculto e login conclui normalmente.

---

## UC-05: Gestão Básica da Allowlist de Membros pelo Regente

**Ator:** Regente (`mode == conductor`)
**Tipo:** `Frontend + Backend`
**Pré-condição:** Usuário autenticado em modo `conductor`. `GET /api/members` sempre sem cache (`cache: "no-store"`, sem snapshot no IndexedDB).

### Fluxo Principal
1. Regente acessa `/gerenciar/membros` a partir de `/gerenciar`.
2. Sistema chama `GET /api/members` com `cache: "no-store"` (sempre direto na API, sem ler/gravar snapshot no IndexedDB) e exibe lista ordenada (regentes primeiro, depois coralistas, em ordem alfabética de e-mail).
3. Regente preenche um e-mail Google, escolhe `Coralista` ou `Regente` e envia (`POST /api/members`).
4. API valida e normaliza o e-mail, verifica unicidade no `choir_id` e retorna `201`.
5. Regente pode alterar o papel (`PATCH /api/members/{id}`) ou clicar em `Remover`, confirmando via `ConfirmDialogHost` (`DELETE /api/members/{id}`).

### Fluxos Alternativos
- **4a.** E-mail duplicado → `409 Conflict` e mensagem de validação.
- **4b.** E-mail ou papel inválido → `400 Bad Request`.
- **5a.** Tentativa de rebaixar ou remover o último regente efetivo → `409 Conflict` (`LAST_CONDUCTOR`).
- **2a.** Sessão em modo `chorister` (ou sem sessão) → `403` (ou `401`).

### Cenários de Teste — Backend Unit
- **Given** `MemberService` com único regente `a@coral.com`
  **When** tenta rebaixar ou remover `a@coral.com`
  **Then** retorna `MemberError::LastConductor`.
- **Given** `MemberService` com `REGENTE_EMAIL=dono@coral.com` e membro `a@coral.com` como `conductor`
  **When** tenta rebaixar `a@coral.com` para `chorister`
  **Then** permite a operação pois `dono@coral.com` garante pelo menos 1 regente efetivo.

### Cenários de Teste — Backend Funcional
- **Given** sessão `chorister`
  **When** chama `GET /api/members` ou `POST /api/members`
  **Then** responde `403`.
- **Given** sessão `conductor`
  **When** cria (`POST`), lista (`GET`), promove (`PATCH`) e remove (`DELETE`) membro
  **Then** responde `201`, `200`, `200` e `204`, respectivamente.

### Cenários de Teste — Backend Integração
- **Given** `PgMemberRepository` com Testcontainers `postgres:17-alpine` e `MongoMemberRepository` com Testcontainers `mongo:7`
  **When** executa CRUD completo e tenta inserir e-mail duplicado com case diferente
  **Then** ambos os adaptadores normalizam e-mail, retornam conflito de duplicidade e persistem alterações.

### Cenários de Teste — Frontend Unit
- **Given** `MembersPage` com lista contendo 1 regente e 1 coralista
  **When** usuário clica em `Remover` no coralista
  **Then** abre `ConfirmDialogHost` (sem usar `window.confirm`) e chama `DELETE` apenas após confirmação.

### Cenários de Teste — Frontend E2E
- **Given** regente autenticado em `/gerenciar/membros`
  **When** adiciona `ana@gmail.com` como `Coralista`, promove para `Regente`, rebaixa para `Coralista` e remove via modal
  **Then** cada mudança persiste após recarregar a página e a proteção do último regente impede ficar sem regente.

---

## UC-06: Ping de Keepalive do Appwrite a Cada 4 Dias no Heartbeat

**Ator:** Sistema (`pg_cron` + `pg_net` diário às `03:00 BRT`, com throttle de `96h` via `cron_runs`)
**Tipo:** `Backend only`
**Pré-condição:** `CRON_SECRET` configurado; opcionalmente `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID` e `APPWRITE_KEEPALIVE_API_KEY` (`users.read`).

### Fluxo Principal
1. `pg_cron` chama `POST /api/cron/heartbeat` com `Authorization: Bearer <CRON_SECRET>`.
2. API valida o bearer token em tempo constante e grava `maintenance` em `cron_runs`.
3. Se `APPWRITE_KEEPALIVE_API_KEY` estiver configurada, API lê `appwrite_keepalive` em `cron_runs`.
4. Se não existir registro ou já tiverem passado `>= 96h` (`4` dias), API faz leitura autenticada mínima em `GET {endpoint}/users` com limite `1` e timeout `APPWRITE_VERIFY_TIMEOUT_SECS`.
5. Se retornar `200`, API grava `appwrite_keepalive` em `cron_runs` e responde `200` com `{ lastRunAt, appwritePing: { status: "ok" } }`.

### Fluxos Alternativos
- **3a.** `APPWRITE_KEEPALIVE_API_KEY` ausente → pula chamada e responde `200` com `appwritePing: { status: "skipped" }`.
- **4a.** Último `appwrite_keepalive` ocorreu há `< 96h` → pula chamada e responde `200` com `appwritePing: { status: "skipped" }`.
- **5a.** Appwrite retorna erro ou timeout → não atualiza `appwrite_keepalive` (garante retry no próximo dia), não falha o heartbeat do Postgres e responde `200` com `appwritePing: { status: "error" }` sem vazar a chave.

### Cenários de Teste — Backend Unit
- **Given** `MaintenanceService` com `appwrite_keepalive` ausente ou com `97h` de idade e ping falso retornando `Ok(())`
  **When** `heartbeat()` executa
  **Then** chama o ping, grava `appwrite_keepalive` e reporta `"ok"`.
- **Given** `MaintenanceService` com `appwrite_keepalive` de `48h` atrás
  **When** `heartbeat()` executa
  **Then** não chama o ping, mantém `maintenance` atualizado e reporta `"skipped"`.
- **Given** `MaintenanceService` com ping devido retornando `Err(...)`
  **When** `heartbeat()` executa
  **Then** não atualiza `appwrite_keepalive` e reporta `"error"` sem falhar `maintenance`.

### Cenários de Teste — Backend Funcional
- **Given** `POST /api/cron/heartbeat` com bearer válido e ping configurado
  **When** a rota é chamada antes e depois de `96h`
  **Then** responde `200` com `appwritePing.status` `"ok"` (quando devido), `"skipped"` (quando `< 96h` ou sem chave) ou `"error"`, sem vazar `APPWRITE_KEEPALIVE_API_KEY`.

### Cenários de Teste — Backend Integração
- **Given** cliente keepalive apontando para servidor HTTP local que verifica `X-Appwrite-Project` e `X-Appwrite-Key`
  **When** `ping_keepalive` executa
  **Then** retorna `Ok` para `200` e `Err` para `401`/`500`/timeout.
