## ADDED Requirements

### Requirement: Login obrigatório com E-mail e PIN (`REGENTE_EMAIL` e `REGENTE_PIN`)
Toda tela e rota da API (exceto `POST /api/auth/login` e `GET /api/auth/session`) SHALL exigir sessão `iron-session` (`401` sem sessão; páginas redirecionam para `/entrar`). `POST /api/auth/login` valida `REGENTE_EMAIL` (case-insensitive) e `REGENTE_PIN` (`timingSafeEqual`), criando sessão de 7 dias com `role: "conductor"` e `mode: "conductor"`. Se faltarem variáveis ou houver cookie inválido, o login é recusado e o erro retorna `401`.

#### Scenario: Rota de leitura e escrita sem sessão
- **WHEN** um cliente sem sessão chama `/api/songs`, `/api/presentations`, `/api/notices`, `/api/choir`, `/api/files/:key` ou qualquer rota protegida
- **THEN** o servidor responde `401` sem revelar dados

#### Scenario: Tela protegida sem sessão
- **WHEN** um usuário sem sessão abre `/`, `/biblioteca`, `/repertorio` ou `/apresentacoes/:id`
- **THEN** o app redireciona para `/entrar` sem exibir conteúdo protegido e volta à URL pedida após o login

#### Scenario: Credenciais erradas com mensagem única
- **WHEN** o usuário envia e-mail errado ou PIN errado para `POST /api/auth/login`
- **THEN** o servidor responde `401` com mensagem única sem revelar qual campo errou

### Requirement: Bloqueio por IP (`Fly-Client-IP` com fallback fixo do servidor)
O sistema SHALL contar tentativas falhas de login no MongoDB (`rateLimits` com TTL de 1 minuto após 5 erros) usando `Fly-Client-IP` quando presente e uma chave fixa do servidor quando ausente. `X-Forwarded-For` e `X-Real-IP` MUST NOT compor a chave.

#### Scenario: Header `X-Forwarded-For` rotativo
- **WHEN** 5 tentativas erradas chegam, cada uma com um `X-Forwarded-For` e `X-Real-IP` diferentes (sem `Fly-Client-IP`)
- **THEN** a 6ª tentativa é recusada com `429` durante o período de bloqueio

### Requirement: Alternância de modo na sessão e bloqueio `403` no modo coralista
Para usuário com `role === "conductor"`, `POST /api/auth/mode` SHALL alternar `mode` na sessão entre `"conductor"` e `"chorister"`. Quando `mode === "chorister"` (ou `role === "chorister"`), rotas exclusivas de regente SHALL responder **`403`** sem alterar dados, e rotas exclusivas de regente na UI redirecionam para `/`. Para usuários com `role === "chorister"`, o controle de modo não aparece e `POST /api/auth/mode` responde `403`.

#### Scenario: Escrita no modo coralista retorna 403
- **WHEN** o regente alterna para o modo coralista e chama `POST /api/songs`, `POST /api/presentations`, `POST /api/notices`, `POST /api/choir`, `DELETE /api/songs/:id` ou `POST /api/trash/purge`
- **THEN** o BFF responde `403` e não altera nada

#### Scenario: Voltar ao modo regente sem novo login
- **WHEN** o regente no modo coralista escolhe `Modo: Regente` no menu do avatar
- **THEN** `POST /api/auth/mode` restaura `mode: "conductor"` e exibe o Início do regente sem pedir PIN de novo

### Requirement: Apresentação em preparação invisível ao coralista
Uma apresentação nova SHALL nascer com `published: false` e status `"preparacao"` quando os campos não forem enviados. O BFF MUST NOT devolver no modo coralista apresentação com `published: false`, status `"preparacao"`, `"realizada"` ou `"arquivada"`, ou fora do período ativo.

#### Scenario: Criar sem `published`
- **WHEN** o regente cria uma apresentação sem enviar `published`
- **THEN** `GET /api/presentations` no modo coralista não a devolve

## REMOVED Requirements

### Requirement: Entrada Direta no App e Alternância de Papel por Variável de Ambiente
**Reason**: Login obrigatório com `REGENTE_EMAIL` + `REGENTE_PIN` substitui entrada direta e variáveis públicas.
**Migration**: Autenticação via `/entrar` e troca de modo via `POST /api/auth/mode`.
