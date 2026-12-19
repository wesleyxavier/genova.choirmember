## UC-01: Login com e-mail, PIN e rate limit

**Ator:** Regente, Corista
**Tipo:** `Frontend + Backend`
**Pré-condição:** o visitante não tem sessão válida. `SESSION_SECRET` (32+ caracteres), `REGENTE_*`, `CORALISTA_*` e `APP_URL` estão no `.env`.

### Fluxo Principal
1. O visitante abre uma rota protegida e o app redireciona para `/entrar?next=<rota>`.
2. O app lê `/config.json`, detecta `display-mode`, lê ou gera o `device_id` (UUID v4) e pede e-mail e PIN. O app envia `client_mode` e `device_id`.
3. A API valida `Origin`, verifica o bloqueio do par (IP, e-mail) e compara credenciais em tempo constante.
4. A API revoga a sessão anterior do mesmo `device_id`, cria a nova no MongoDB (guarda só o HMAC do identificador) e define `coral_session`.
5. O app redireciona para `next` (só caminho local) ou para `/`.

### Fluxos Alternativos
- **3a.** `Origin` fora de `APP_URL` e da allowlist → `403`.
- **3b.** Par (IP, e-mail) bloqueado → `429` com `retryAfterSeconds`.
- **3c.** Credencial inválida → `401` e soma uma falha. Na 5ª, bloqueia o par por 1 min.
- **3d.** Campo com operador (`{"$ne":""}`) → `400`, sem consulta de credencial.
- **2a.** JSON inválido, `client_mode` inválido ou `device_id` que não é UUID v4 → `400`.
- **4a.** A conta já tem `MAX_SESSIONS_PER_ACCOUNT` sessões → a API revoga a menos recente.
- **Inicialização.** `SESSION_SECRET` ausente ou curto → a API não sobe.
- **5a.** `next` externo (`//evil.com`) ou `/entrar` → vai para `/`.

### Cenários de Teste — Backend Unit
- **Given** 4 falhas para o par (IP A, e-mail X) **When** ocorre a 5ª **Then** `blockedUntil` fica 60 s à frente.
- **Given** par (A, X) bloqueado **When** chega tentativa de (B, X) **Then** não está bloqueada.
- **Given** `next=//evil.com` **When** resolve o destino **Then** retorna `/`.
- **Given** credenciais do corista **When** verifica **Then** o papel é `chorister`.
- **Given** `SESSION_SECRET` com 10 caracteres **When** carrega a config **Then** retorna erro que nomeia a variável.
- **Given** um `session_id` **When** gera o hash **Then** o valor guardado difere do identificador do cookie.
- **Given** sessão existente no `device_id` D **When** novo login em D **Then** a anterior é revogada.

### Cenários de Teste — Backend Funcional
- **Given** regente configurado **When** `POST /api/auth/login` com credenciais certas, `client_mode=web`, `device_id` válido e `Origin` igual a `APP_URL` **Then** `200` e `Set-Cookie: coral_session; HttpOnly; SameSite=Lax`.
- **Given** PIN errado **When** `POST /api/auth/login` **Then** `401` sem cookie.
- **Given** par (IP, e-mail) com 5 falhas **When** `POST /api/auth/login` **Then** `429` com `retryAfterSeconds`.
- **Given** `Origin: https://evil.example` **When** `POST /api/auth/login` **Then** `403`.
- **Given** corpo `{"email":"a@b.c","pin":{"$ne":""}}` **When** `POST /api/auth/login` **Then** `400`.
- **Given** `device_id` que não é UUID v4 **When** `POST /api/auth/login` **Then** `400`.
- **Given** corpo que não é JSON **When** `POST /api/auth/login` **Then** `400 {"error":"Invalid JSON payload"}`.
- **Given** login nos aparelhos A e B **When** os dois chamam `GET /api/auth/session` **Then** os dois respondem `200`.

### Cenários de Teste — Backend Integração
- **Given** MongoDB real (Testcontainers) **When** login válido **Then** existe 1 sessão com `client_mode`, `device_id`, `last_activity_at` e `expires_at`, e nenhum campo contém o cookie em claro.
- **Given** 5 falhas gravadas **When** a API reinicia **Then** o bloqueio continua.
- **Given** a conta com 20 sessões **When** o 21º aparelho entra **Then** a sessão menos recente deixa de existir.

### Cenários de Teste — Frontend Unit
- **Given** o formulário de `/entrar` **When** a API responde `429` **Then** exibe o tempo de espera.
- **Given** o app em modo standalone **When** envia o login **Then** o corpo leva `client_mode=pwa_standalone`.
- **Given** nenhum `device_id` guardado **When** o app abre **Then** gera um UUID v4 e o reutiliza nas aberturas seguintes.
- **Given** `/config.json` com `apiBaseUrl` vazio **When** o app inicia **Then** as chamadas usam a mesma origem.

### Cenários de Teste — Frontend E2E
- **Given** visitante em `/gerenciar` **When** faz login como regente **Then** abre `/gerenciar`.
- **Given** visitante em `/entrar` **When** informa o PIN do corista **Then** vê `Olá, Coralista!`.
- **Given** visitante em `/entrar` **When** erra 5 vezes **Then** vê o bloqueio com contagem.

---

## UC-02: Autorização por papel (401 e 403)

**Ator:** Regente, Corista, cliente sem sessão
**Tipo:** `Backend only`
**Pré-condição:** existem sessões válidas de regente e de corista.

### Fluxo Principal
1. O cliente chama um endpoint de regente (`songs`, `presentations`, `import`, `storage`, `trash/purge`, `choir`).
2. O extractor Axum lê `coral_session`, calcula o HMAC e busca a sessão.
3. O extractor confere expiração e papel.
4. O handler executa e a API responde.

### Fluxos Alternativos
- **2a.** Sem cookie ou sessão desconhecida → `401`.
- **3a.** Sessão expirada → `401` e revoga.
- **3b.** Papel corista em rota de regente → `403`, sem efeito colateral.
- **4a.** Corista em rota permitida (`GET /api/files/:key` de arquivo ativo) → executa.

### Cenários de Teste — Backend Unit
- **Given** sessão de corista **When** o extractor exige regente **Then** retorna `Forbidden`.
- **Given** sessão com `expires_at` no passado **When** o extractor valida **Then** retorna `Unauthorized`.

### Cenários de Teste — Backend Funcional
- **Given** sessão de corista **When** `POST /api/songs` **Then** `403` e nenhuma música criada.
- **Given** sem cookie **When** `GET /api/songs` **Then** `401`.
- **Given** sessão de regente **When** `GET /api/songs` **Then** `200`.
- **Given** sessão de corista **When** `DELETE /api/trash/purge` **Then** `403`.

### Cenários de Teste — Backend Integração
- **Given** MongoDB com sessão de corista **When** chama um endpoint de regente **Then** a coleção `songs` não muda.

---

## UC-03: Expiração por inatividade na web (15 min)

**Ator:** Regente, Corista
**Tipo:** `Frontend + Backend`
**Pré-condição:** sessão com `client_mode=web` e navegador aberto.

### Fluxo Principal
1. O usuário age (clique ou tecla). A tela envia mensagem ao `session.worker.ts`.
2. O worker chama a API de sessão em thread separada.
3. A API confere `now - last_activity_at <= 15 min` e atualiza `last_activity_at`.
4. A tela segue responsiva.

### Fluxos Alternativos
- **3a.** Mais de 15 min inativo → `401`, revoga a sessão. O worker avisa a tela e o app vai para `/entrar`.
- **2a.** Falha de rede → o worker mantém o estado e tenta de novo na próxima ação, sem deslogar.
- **2b.** Mais de 2 h sem validar → o app marca `pendingLogout` no IndexedDB e bloqueia a tela. Ao voltar a rede, a primeira chamada é `POST /api/auth/logout` (idempotente) e depois abre `/entrar`.
- **1a.** Aba em segundo plano sem ação → não conta como atividade.

### Cenários de Teste — Backend Unit
- **Given** `last_activity_at` há 10 min **When** valida **Then** válida e atualiza o campo.
- **Given** `last_activity_at` há 16 min **When** valida **Then** expirada.
- **Given** `last_activity_at` há exatamente 15 min **When** valida **Then** válida (limite inclusivo).

### Cenários de Teste — Backend Funcional
- **Given** sessão web com atividade há 16 min **When** `GET /api/auth/session` **Then** `401` e `Set-Cookie` que expira `coral_session`.
- **Given** sessão web com atividade há 10 min **When** `GET /api/auth/session` **Then** `200` autenticado.

### Cenários de Teste — Backend Integração
- **Given** sessão no MongoDB **When** expira por inatividade **Then** o documento é removido ou marcado revogado.

### Cenários de Teste — Frontend Unit
- **Given** o `session.worker.ts` **When** recebe `userAction` **Then** chama a API e responde à tela sem usar a thread principal.
- **Given** o worker recebe `401` **When** processa **Then** envia `sessionExpired` à tela.
- **Given** falha de rede há 30 min **When** o worker valida **Then** não envia `sessionExpired`.
- **Given** falha de rede há mais de 2 h **When** o worker valida **Then** grava `pendingLogout`.

### Cenários de Teste — Frontend E2E
- **Given** regente logado na web **When** o relógio avança 16 min e ele clica **Then** o app abre `/entrar`.
- **Given** regente logado na web **When** age a cada 10 min **Then** continua na tela.
- **Given** regente na web **When** fica 2 h sem rede e reconecta **Then** o app chama `logout` antes de qualquer outra rota e a próxima tela é `/entrar`.

---

## UC-04: Sessão PWA de 30 dias com renovação

**Ator:** Regente, Corista
**Tipo:** `Frontend + Backend`
**Pré-condição:** app instalado (`display-mode: standalone`), login com `client_mode=pwa_standalone`.

### Fluxo Principal
1. O usuário age. O worker chama a API de sessão.
2. A API confere `expires_at` e atualiza `last_activity_at`.
3. Se faltam 5 dias ou menos, a API define `expires_at` para 30 dias a partir de agora e devolve o `expiresAt` novo.
4. O app continua sem interrupção.

### Fluxos Alternativos
- **2a.** `expires_at` no passado → `401`, sem renovação, volta a `/entrar`.
- **3a.** Faltam mais de 5 dias → mantém `expires_at`.
- **3b.** Duas ações seguidas dentro da janela → só a primeira renova.
- **Sem regra de 15 min:** a inatividade de 15 min não se aplica a `pwa_standalone`.
- **Confiança em `client_mode`:** o servidor limita o TTL a 30 dias, mesmo que o cliente declare o modo.

### Cenários de Teste — Backend Unit
- **Given** faltam 4 dias **When** valida **Then** `expires_at = now + 30 d`.
- **Given** faltam 5 dias exatos **When** valida **Then** renova (limite inclusivo).
- **Given** faltam 6 dias **When** valida **Then** não renova.
- **Given** `expires_at` passado **When** valida **Then** não renova.

### Cenários de Teste — Backend Funcional
- **Given** sessão standalone com 4 dias restantes **When** `GET /api/auth/session` **Then** `200` e `expiresAt` ≈ agora + 30 d.
- **Given** sessão standalone com exatamente 5 dias restantes (25 dias após o login) **When** `GET /api/auth/session` **Then** `200` e `expiresAt` = agora + 30 d.
- **Given** sessão standalone com 6 dias restantes **When** `GET /api/auth/session` **Then** `200` e `expiresAt` não muda.
- **Given** sessão standalone expirada **When** `GET /api/auth/session` **Then** `401`.

### Cenários de Teste — Backend Integração
- **Given** MongoDB real **When** duas chamadas simultâneas na janela de renovação **Then** `expires_at` é atualizado uma única vez.

### Cenários de Teste — Frontend Unit
- **Given** `matchMedia('(display-mode: standalone)')` verdadeiro **When** monta o login **Then** `client_mode=pwa_standalone`.
- **Given** a resposta traz `expiresAt` novo **When** o worker recebe **Then** a tela guarda o novo valor.

### Cenários de Teste — Frontend E2E
- **Given** app standalone com 4 dias restantes **When** o usuário age **Then** a sessão continua e o novo `expiresAt` fica 30 dias à frente.

---

## UC-05: Logout e cutover do cookie antigo

**Ator:** Regente, Corista
**Tipo:** `Backend only`
**Pré-condição:** o cliente tem `coral_session` válido, ou só o cookie antigo `choirmember_regente_session`.

### Fluxo Principal
1. O usuário chama `POST /api/auth/logout`.
2. A API valida `Origin`, apaga a sessão no MongoDB e expira `coral_session`.
3. A API responde `204`.

### Fluxos Alternativos
- **1a.** Logout repetido ou sem sessão → `204` (idempotente).
- **1b.** Cliente com só o cookie antigo → qualquer endpoint protegido responde `401` com `Set-Cookie` que expira `choirmember_regente_session`.
- **1c.** Cliente com os dois cookies → vale só `coral_session`, e a API também expira o antigo.
- **2a.** `Origin` inválido → `403`, sessão mantida.

### Cenários de Teste — Backend Unit
- **Given** só o cookie antigo **When** o extractor resolve **Then** `Unauthorized` com instrução de expirar o cookie.

### Cenários de Teste — Backend Funcional
- **Given** sessão válida **When** `POST /api/auth/logout` **Then** `204` e `Set-Cookie` expirando `coral_session`.
- **Given** logout já feito **When** `POST /api/auth/logout` de novo **Then** `204`.
- **Given** só `choirmember_regente_session` **When** `GET /api/songs` **Then** `401` e `Set-Cookie` expirando o cookie antigo.
- **Given** `Origin: https://evil.example` **When** `POST /api/auth/logout` **Then** `403`.

### Cenários de Teste — Backend Integração
- **Given** sessão no MongoDB **When** logout **Then** o documento não existe mais.
- **Given** sessão revogada **When** chama `GET /api/auth/session` com o mesmo cookie **Then** `401`.

---

## UC-06: Servir arquivo do GridFS com `Range`

**Ator:** Regente, Corista
**Tipo:** `Backend only`
**Pré-condição:** o arquivo existe no GridFS e a sessão é válida.

### Fluxo Principal
1. O cliente chama `GET /api/files/:key`, com ou sem `Range`.
2. A API valida a chave (24 caracteres hexadecimais) e a sessão.
3. O use case confere o acesso: regente lê tudo, corista lê só arquivo ativo de música ativa.
4. A API faz streaming do GridFS e responde `200`, ou `206` para `Range` válido.
5. A resposta leva `Content-Type`, `Content-Disposition: inline`, `Accept-Ranges: bytes`, `Cache-Control: private, no-store` e `X-Content-Type-Options: nosniff`.

### Fluxos Alternativos
- **2a.** Chave malformada ou inexistente → `401`, mesmo corpo do bloqueado.
- **2b.** Sem sessão → `401`.
- **3a.** Corista pede arquivo inativo → `401`, mesmo corpo da chave inexistente.
- **4a.** `Range` insatisfazível → `416` com `Content-Range: bytes */<size>`.
- **4b.** `Range` aberto (`bytes=100-`) ou sufixo (`bytes=-50`) → `206` com o trecho correto.
- **4c.** O cliente cancela a conexão no meio → o stream fecha sem erro `500`.

### Cenários de Teste — Backend Unit
- **Given** `bytes=0-99` e tamanho 1000 **When** parseia **Then** início 0 e fim 99.
- **Given** `bytes=-50` e tamanho 1000 **When** parseia **Then** 950 a 999.
- **Given** `bytes=2000-` e tamanho 1000 **When** parseia **Then** insatisfazível.
- **Given** corista e arquivo inativo **When** o use case roda **Then** `AccessDenied`.

### Cenários de Teste — Backend Funcional
- **Given** arquivo ativo **When** `GET` com `Range: bytes=0-99` como corista **Then** `206`, 100 bytes e `Content-Range: bytes 0-99/<size>`.
- **Given** arquivo ativo **When** `GET` sem `Range` **Then** `200` e `Content-Length` igual ao tamanho.
- **Given** `Range: bytes=999999999-` **When** `GET` **Then** `416`.
- **Given** arquivo inativo **When** o corista faz `GET` **Then** `401`, igual ao `GET /api/files/abc`.
- **Given** arquivo inativo **When** o regente faz `GET` **Then** `200`.

### Cenários de Teste — Backend Integração
- **Given** MongoDB real com GridFS e um PDF de 1 MB **When** `GET` com `Range` no meio **Then** os bytes devolvidos batem com os gravados.
- **Given** conexão cancelada no meio **When** a API termina **Then** nenhum cursor ou stream fica aberto.

---

## UC-07: Abrir rota da SPA com fallback e guard de UX

**Ator:** Regente, Corista, Visitante
**Tipo:** `Frontend + Backend`
**Pré-condição:** o `dist/` foi gerado e o Axum está no ar.

### Fluxo Principal
1. O usuário abre uma URL (`/repertorio`) direto no navegador.
2. O Axum não encontra o arquivo e devolve `dist/index.html` com `200`.
3. A SPA lê `/config.json`, consulta a sessão e o React Router resolve a rota.
4. O guard confere o papel só para decidir a navegação.
5. A tela chama `/api/*`, que revalida sessão e papel no servidor.

### Fluxos Alternativos
- **3a.** Sem sessão → `/entrar?next=<rota>`.
- **4a.** Corista em rota de regente → `/`. Se ele chamar a API à mão, recebe `403`.
- **2a.** Caminho `/api/inexistente` → `404` em JSON, sem `index.html`.
- **2b.** Asset ausente (`/assets/x.js`) → `404`, não `index.html`.
- **2c.** `/wasm/opus_encoder.wasm` → `Content-Type: application/wasm`.

### Cenários de Teste — Backend Unit
- **Given** a função de fallback **When** o caminho começa com `/api` **Then** não cai no `index.html`.

### Cenários de Teste — Backend Funcional
- **Given** `dist/index.html` **When** `GET /repertorio` **Then** `200` com o HTML da SPA.
- **Given** a API no ar **When** `GET /api/nao-existe` **Then** `404` JSON.
- **Given** o arquivo `.wasm` **When** `GET /wasm/opus_encoder.wasm` **Then** `200` e `application/wasm`.
- **Given** qualquer rota **When** `GET /` **Then** a resposta contém `X-Content-Type-Options`, `X-Frame-Options` e `Content-Security-Policy`.

### Cenários de Teste — Backend Integração
- **Given** o container construído **When** `GET /repertorio` e `GET /config.json` **Then** as duas respostas vêm da mesma origem.

### Cenários de Teste — Frontend Unit
- **Given** sessão de corista **When** o guard avalia `/lixeira` **Then** redireciona para `/`.
- **Given** sem sessão **When** o guard avalia `/gerenciar` **Then** redireciona para `/entrar?next=%2Fgerenciar`.

### Cenários de Teste — Frontend E2E
- **Given** visitante sem sessão **When** abre `/gerenciar` **Then** vê `/entrar` e, após o login, volta a `/gerenciar`.
- **Given** corista logado **When** digita `/lixeira` na barra **Then** cai em `/`.
- **Given** corista logado **When** chama `POST /api/songs` pelo console **Then** recebe `403`.
- **Given** qualquer usuário **When** abre o `dist/` **Then** nenhum segredo aparece nos arquivos.

---

## UC-08: Estudo offline do corista na PWA

**Ator:** Corista
**Tipo:** `Frontend only`
**Pré-condição:** o corista tem sessão, o app está instalado e a música foi sincronizada.

### Fluxo Principal
1. O corista abre uma música com rede. O `ChoristerOfflineSync` baixa PDF e áudios do naipe para o Cache Storage.
2. O corista perde a rede.
3. O app abre a música a partir do armazenamento local.
4. O corista lê o PDF e toca o áudio.

### Fluxos Alternativos
- **1a.** Falta espaço ou cota → aviso na tela, sem travar.
- **3a.** Arquivo não sincronizado → mensagem "indisponível offline".
- **3b.** As chamadas `/api/*` nunca são servidas do cache do service worker.
- **4a.** O app reabre offline depois de fechar → a casca da SPA vem do precache e os arquivos, do Cache Storage.

### Cenários de Teste — Frontend Unit
- **Given** o sync com 2 arquivos **When** conclui **Then** os dois ficam no Cache Storage.
- **Given** o armazenamento cheio **When** o sync roda **Then** sinaliza erro de cota sem lançar exceção.
- **Given** a regra do service worker **When** a URL é `/api/songs` **Then** a estratégia é `NetworkOnly`.

### Cenários de Teste — Frontend E2E
- **Given** música sincronizada **When** a rede cai e o corista abre a música **Then** vê o PDF e toca o áudio.
- **Given** música não sincronizada **When** a rede cai **Then** vê "indisponível offline".
- **Given** app fechado e reaberto sem rede **When** abre `/repertorio` **Then** a casca carrega.

---

## UC-09: Codificar áudio em Web Worker

**Ator:** Regente
**Tipo:** `Frontend only`
**Pré-condição:** `public/wasm/opus_encoder.wasm` existe no build e o regente está em `/gerenciar` ou `/biblioteca/nova`.

### Fluxo Principal
1. O regente escolhe um áudio (`mp3`, `wav`, `m4a`, `flac` e outros).
2. A tela envia o arquivo ao `opus-encoder.worker.ts`.
3. O worker carrega `/wasm/opus_encoder.wasm` e codifica em Opus, com taxa limitada a 96 kbps.
4. A tela mostra o progresso e recebe o arquivo codificado.
5. A tela envia o resultado à API com `Idempotency-Key`.

### Fluxos Alternativos
- **1a.** Extensão não suportada → erro de validação, sem worker.
- **3a.** `.wasm` ausente ou com falha de rede → mensagem clara, sem travar a tela.
- **3b.** O regente cancela (`AbortSignal`) → o worker para e libera a memória.
- **5a.** Falha no envio → permite repetir com a mesma `Idempotency-Key`.

### Cenários de Teste — Frontend Unit
- **Given** bitrate 128 kbps **When** valida **Then** limita a 96 kbps.
- **Given** o `.wasm` responde `404` **When** carrega **Then** rejeita com mensagem que nomeia o caminho.
- **Given** `AbortSignal` acionado **When** codifica **Then** para e libera o buffer.
- **Given** extensão `.txt` **When** valida **Then** recusa.

### Cenários de Teste — Frontend E2E
- **Given** regente em `/gerenciar` **When** anexa um `.wav` **Then** a tela segue responsiva e o progresso chega a 100%.
- **Given** a rede falha no envio **When** o regente repete **Then** nasce um único arquivo.

---

## UC-10: Subir o ambiente em Docker e mudar a URL pelo `.env`

**Ator:** Dev
**Tipo:** `Backend only`
**Pré-condição:** Docker instalado, `.env` na raiz criado do `.env.example`.

### Fluxo Principal
1. O dev roda `docker compose up --build`.
2. Sobem `mongo:7` e o container único (binário `api` + `dist/`).
3. A API valida a config: `SESSION_SECRET` com 32+ caracteres, `MONGODB_URI` e `APP_URL`.
4. O dev abre `http://localhost:3001`.
5. Para mudar a URL, ele edita `APP_URL` e `CORS_ALLOWED_ORIGINS` no `.env` e roda `docker compose up`, sem rebuild.

### Fluxos Alternativos
- **3a.** `SESSION_SECRET` ausente ou curto → a API sai com erro que nomeia a variável.
- **3b.** O MongoDB demora a subir → a API tenta de novo por um tempo limitado e sai com erro claro.
- **5a.** A imagem não pode conter `.env`, `node_modules` nem `target`.

### Cenários de Teste — Backend Unit
- **Given** `SESSION_SECRET` de 10 caracteres **When** carrega a config **Then** erro que nomeia `SESSION_SECRET`.
- **Given** `APP_URL=https://x.example` **When** monta os cookies **Then** `Secure` ativo.
- **Given** `CORS_ALLOWED_ORIGINS` vazia **When** monta o CORS **Then** nenhuma origem permitida.

### Cenários de Teste — Backend Funcional
- **Given** o ambiente no ar **When** `GET /config.json` **Then** `200`, `apiBaseUrl` do ambiente e nenhum segredo.
- **Given** `APP_URL` alterada e reinício **When** `POST` com a `Origin` nova **Then** aceita, e a antiga recebe `403`.

### Cenários de Teste — Backend Integração
- **Given** `docker compose up --build` **When** `GET http://localhost:3001/` **Then** `200` com a SPA.
- **Given** a imagem construída **When** inspeciona o sistema de arquivos **Then** não há `.env`, `node_modules` nem `target`.

---

## UC-11: Criar dado de forma idempotente

**Ator:** Regente
**Tipo:** `Backend only`
**Pré-condição:** sessão de regente válida.

### Fluxo Principal
1. O cliente envia `POST /api/songs` com `Idempotency-Key`.
2. A API procura a chave (por usuário e rota). Se não existe, executa, grava a chave e a resposta (TTL 24 h) e responde.
3. Se a chave existe com o mesmo corpo, devolve a resposta gravada, sem criar outro registro.

### Fluxos Alternativos
- **2a.** Sem `Idempotency-Key` → cria normalmente.
- **3a.** Mesma chave e corpo diferente → `422`.
- **3b.** Duas chamadas simultâneas com a mesma chave → só uma executa, e a outra espera ou recebe `409`.
- **3c.** Chave de outro usuário ou outra rota → não reaproveita.
- **3d.** Chave expirada (24 h) → executa de novo.

### Cenários de Teste — Backend Unit
- **Given** chave nova **When** o serviço registra **Then** executa uma vez.
- **Given** a mesma chave com hash de corpo diferente **When** consulta **Then** `Conflict`.

### Cenários de Teste — Backend Funcional
- **Given** `POST /api/songs` com chave K **When** repete com a mesma chave e corpo **Then** as duas respostas são iguais e existe 1 música.
- **Given** a chave K **When** repete com outro corpo **Then** `422`.
- **Given** o mesmo `DELETE` duas vezes **When** repete **Then** o estado final é igual e não há `500`.

### Cenários de Teste — Backend Integração
- **Given** MongoDB real **When** 2 `POST` simultâneos com a chave K **Then** existe 1 só registro.
- **Given** TTL vencido **When** o índice TTL roda **Then** a chave some.

---

## UC-12: Barrar origem não permitida, injeção e upload malicioso

**Ator:** Atacante (cliente não confiável)
**Tipo:** `Backend only`
**Pré-condição:** a API no ar com `APP_URL` configurada.

### Fluxo Principal
1. O atacante envia requisição que muda estado com `Origin` estranha, corpo com operador NoSQL, upload grande ou nome de arquivo malicioso.
2. A API recusa antes de executar o handler: `403`, `400` ou `413`.
3. Nenhum dado muda e a resposta não revela detalhe interno.

### Fluxos Alternativos
- **1a.** `Origin` ausente mas `Referer` válido → aceita.
- **1b.** `Origin` e `Referer` ausentes em método que muda estado → `403`.
- **1c.** Origem em `CORS_ALLOWED_ORIGINS` → aceita e envia CORS só para ela.
- **3a.** O MongoDB cai → `500` genérico.

### Cenários de Teste — Backend Unit
- **Given** nome `../../x.pdf` **When** sanitiza **Then** rejeita ou devolve só o nome base.
- **Given** campo `{"$ne":""}` **When** valida o esquema **Then** rejeita.

### Cenários de Teste — Backend Funcional
- **Given** `Origin: https://evil.example` **When** `POST /api/songs` **Then** `403`.
- **Given** PDF de 11 MB **When** `POST` de upload **Then** `413`.
- **Given** qualquer rota **When** `GET /` **Then** a resposta tem `X-Content-Type-Options`, `X-Frame-Options` e `Content-Security-Policy`.
- **Given** o MongoDB indisponível **When** `GET /api/songs` **Then** `500` genérico, sem texto do driver.

### Cenários de Teste — Backend Integração
- **Given** MongoDB real **When** envia `{"title":{"$gt":""}}` **Then** `400` e nenhum documento é lido nem alterado.
- **Given** os logs da API **When** ocorre um login falho **Then** o log não contém o PIN.
