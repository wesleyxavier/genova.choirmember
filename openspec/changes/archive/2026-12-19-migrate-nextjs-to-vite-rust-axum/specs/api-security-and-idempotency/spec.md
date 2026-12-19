## ADDED Requirements

### Requirement: Validação de Origin em métodos que mudam estado
A API SHALL validar o cabeçalho `Origin` (ou `Referer`, na falta dele) em `POST`, `PUT`, `PATCH` e `DELETE`. A origem MUST coincidir com `APP_URL` ou constar em `CORS_ALLOWED_ORIGINS`. Caso contrário, a API SHALL responder `403` sem executar a ação.

#### Scenario: Origem permitida
- **WHEN** `POST /api/songs` chega com `Origin` igual a `APP_URL`
- **THEN** a API processa a requisição.

#### Scenario: Origem desconhecida
- **WHEN** `POST /api/songs` chega com `Origin: https://evil.example`
- **THEN** a API responde `403` e não grava nada.

### Requirement: CORS por allowlist vinda do ambiente
A API SHALL enviar cabeçalhos CORS apenas para origens listadas em `CORS_ALLOWED_ORIGINS` (lista separada por vírgula). Com a variável vazia ou ausente, a API MUST NOT enviar cabeçalho CORS. A API MUST NOT responder `Access-Control-Allow-Origin: *` quando houver credencial.

#### Scenario: CORS desligado por padrão
- **WHEN** `CORS_ALLOWED_ORIGINS` está vazia e o cliente envia `Origin: https://outro.example` em `GET /api/auth/session`
- **THEN** a resposta não contém `Access-Control-Allow-Origin`.

#### Scenario: Origem na allowlist
- **WHEN** `CORS_ALLOWED_ORIGINS=https://app.example` e o cliente envia `Origin: https://app.example`
- **THEN** a resposta contém `Access-Control-Allow-Origin: https://app.example` e `Access-Control-Allow-Credentials: true`.

### Requirement: Idempotência em criações
`POST` que cria dado (`songs`, `presentations`, `notices`, `import` e upload de arquivo) SHALL aceitar o cabeçalho `Idempotency-Key`. A API SHALL gravar a chave e a resposta no MongoDB com TTL de 24 horas, por usuário e rota. Repetir a mesma chave com o mesmo corpo SHALL devolver a resposta original sem criar outro registro. Repetir a chave com corpo diferente SHALL responder `422`. `PUT` e `DELETE` SHALL ser idempotentes, e `logout` repetido SHALL responder `204`.

#### Scenario: Repetição da mesma criação
- **WHEN** o cliente envia duas vezes `POST /api/songs` com a mesma `Idempotency-Key` e o mesmo corpo
- **THEN** a API cria uma só música e devolve a mesma resposta nas duas chamadas.

#### Scenario: Mesma chave, corpo diferente
- **WHEN** o cliente reutiliza a `Idempotency-Key` com outro corpo
- **THEN** a API responde `422` e não cria registro.

#### Scenario: DELETE repetido
- **WHEN** o cliente chama `DELETE` do mesmo recurso duas vezes
- **THEN** o estado final é o mesmo e a segunda chamada não retorna erro `500`.

### Requirement: Proteção contra força bruta e injeção
O rate limit de PIN SHALL contar falhas pela chave `(IP, e-mail)`, de modo que erros de um aparelho não bloqueiem outros usuários da mesma conta nem da mesma rede. A comparação de PIN e credencial SHALL usar tempo constante. As entradas JSON SHALL ser tipadas por esquema, e a API MUST rejeitar com `400` campos com chaves iniciadas por `$` ou contendo `.` onde o esquema espera texto.

#### Scenario: Operador NoSQL no PIN
- **WHEN** o cliente envia `{"email":"a@b.c","pin":{"$ne":""}}` em `POST /api/auth/login`
- **THEN** a API responde `400` e não consulta credencial.

#### Scenario: Bloqueio só do par IP e e-mail
- **WHEN** 5 falhas chegam do IP A para o e-mail X
- **THEN** a API bloqueia o par (A, X) por 1 minuto, e o IP B continua podendo entrar com o e-mail X.

### Requirement: Limites e validação de upload
A API SHALL limitar o tamanho do corpo por rota, validar tipo e extensão (PDF até 10 MB, áudio Opus/AAC), sanitizar o nome do arquivo e rejeitar caminho relativo (`..`, `/`, `\`).

#### Scenario: PDF acima do limite
- **WHEN** o regente envia um PDF de 11 MB
- **THEN** a API responde `413` e não grava no GridFS.

#### Scenario: Nome de arquivo com caminho
- **WHEN** o nome do arquivo é `../../etc/passwd.pdf`
- **THEN** a API grava só o nome sanitizado ou responde `400`.

### Requirement: Cabeçalhos de segurança
Toda resposta da API e dos estáticos SHALL incluir `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` e uma `Content-Security-Policy` restritiva que permite `wasm`. A API SHALL enviar `Strict-Transport-Security` quando `APP_URL` começar com `https://`.

#### Scenario: Cabeçalhos presentes
- **WHEN** o cliente pede `GET /`
- **THEN** a resposta contém `X-Content-Type-Options`, `X-Frame-Options` e `Content-Security-Policy`.

### Requirement: Erros e logs sem dado sensível
A API MUST NOT incluir stack trace, consulta nem segredo nas respostas de erro. Os logs MUST NOT conter PIN, cookie, `SESSION_SECRET` nem `MONGODB_URI` com senha.

#### Scenario: Falha interna
- **WHEN** o MongoDB fica indisponível durante `GET /api/songs`
- **THEN** a API responde `500` com mensagem genérica e sem detalhe do driver.
