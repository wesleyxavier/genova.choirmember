# Spec Delta

## Purpose

Define o contrato de deploy nativo sem Docker do monorepo `genova.choirmember` em dois projetos independentes na Vercel (API serverless Rust/Axum e SPA/PWA estática Vite), preservando segurança de mesma origem, conectividade resiliente com MongoDB Atlas e visibilidade sobre os limites do plano Hobby.

## ADDED Requirements

### Requirement: Deploy em dois projetos Vercel independentes sem Docker
O monorepo SHALL ser publicável na Vercel como dois projetos independentes sem Docker: `genova-choirmember-api` (`rootDirectory: apps/api`, runtime nativo Rust serverless) e `genova-choirmember-web` (`rootDirectory: apps/web`, SPA/PWA estática na CDN). O entrypoint local e `docker/compose.app.yml` SHALL permanecer funcionais exclusivamente para desenvolvimento local.

#### Scenario: Deploy independente do frontend e da API
- **WHEN** os projetos `genova-choirmember-web` e `genova-choirmember-api` são publicados na Vercel a partir de seus respectivos `rootDirectory`
- **THEN** o frontend serve arquivos estáticos e fallback SPA pela CDN e a API responde às rotas `/api/*` e `/config.json` via runtime nativo sem container Docker

#### Scenario: Desenvolvimento local preservado
- **WHEN** um desenvolvedor executa a aplicação localmente via Docker Compose ou binário local
- **THEN** o entrypoint local da API continua operando sem depender da configuração serverless da Vercel

### Requirement: Proxy de mesma origem para sessão e proteção CSRF
O projeto `genova-choirmember-web` SHALL encaminhar requisições `/api/:path*` e `/config.json` para a URL pública da API via rewrite no proxy da Vercel, mantendo navegação em mesma origem para o cookie `coral_session` (`HttpOnly; SameSite=Lax; Secure`) e para a validação de `Origin`/`Referer`.

#### Scenario: Login e chamadas autenticadas em mesma origem
- **WHEN** o usuário envia `POST /api/auth/login` e em seguida acessa rotas `/api/*` pela URL pública do frontend
- **THEN** o proxy encaminha a requisição à API preservando cookies e cabeçalho `Origin`, e o cookie `coral_session` é emitido e reenviado com `HttpOnly; SameSite=Lax; Secure`

#### Scenario: Origem não autorizada bloqueada
- **WHEN** uma requisição mutável chega à API com `Origin` ou `Referer` ausente ou diferente de `APP_URL` e de `CORS_ALLOWED_ORIGINS`
- **THEN** a API rejeita a requisição com HTTP `403`

### Requirement: Variáveis de ambiente secretas em MAIÚSCULAS
O projeto `genova-choirmember-api` SHALL obter suas credenciais e URL pública exclusivamente de variáveis de ambiente `Secret` (`sensitive`) em MAIÚSCULAS: `MONGODB_URI`, `SESSION_SECRET`, `REGENTE_EMAIL`, `REGENTE_PIN`, `CORALISTA_EMAIL`, `CORALISTA_PIN` e `APP_URL`. `APP_URL` SHALL corresponder à URL pública do frontend (ou esta URL SHALL constar em `CORS_ALLOWED_ORIGINS`).

#### Scenario: Inicialização com configuração válida
- **WHEN** todas as variáveis obrigatórias estão definidas com `SESSION_SECRET` de pelo menos 32 caracteres e `APP_URL` HTTPS do frontend
- **THEN** a API inicia sem erro, ativa o atributo `Secure` no cookie de sessão e aceita requisições originadas do frontend

#### Scenario: Falha segura com segredo ausente ou curto
- **WHEN** `SESSION_SECRET` está ausente ou possui menos de 32 caracteres
- **THEN** a API recusa a inicialização indicando o erro de configuração sem expor valores secretos

### Requirement: Conectividade MongoDB Atlas e log seguro no stderr
A API SHALL conectar ao MongoDB Atlas com TLS e timeouts explícitos de `5s` para `connect_timeout` e `server_selection_timeout`, registrando erros reais de conexão no `stderr` sem vazar `MONGODB_URI` nem credenciais em logs ou respostas HTTP.

#### Scenario: Erro de conexão com o banco registrado com segurança
- **WHEN** a conexão ou seleção de servidor no MongoDB Atlas falha ou excede `5s`
- **THEN** a API registra o erro real no `stderr` sem incluir `MONGODB_URI` ou credenciais e responde com falha controlada ao cliente

### Requirement: Restrições operacionais do plano Vercel Hobby
O deploy no plano Vercel Hobby SHALL documentar e respeitar a duração máxima de `300 s` (Fluid Compute) e o limite de payload de `4.5 MB` para request e response. Uploads de PDF entre `4.5 MB` e `10 MB` SHALL ser registrados como restrição conhecida desta entrega, com evolução planejada via Signed URLs em Object Storage atrás da interface `FileStore`.

#### Scenario: Documentação explícita do limite de payload
- **WHEN** um operador consulta a documentação ou especificações do deploy Vercel Hobby
- **THEN** encontra o limite de `4.5 MB` de request/response, o limite de `300 s` de duração e o registro de PDFs até `10 MB` como evolução futura via Signed URLs atrás de `FileStore`
