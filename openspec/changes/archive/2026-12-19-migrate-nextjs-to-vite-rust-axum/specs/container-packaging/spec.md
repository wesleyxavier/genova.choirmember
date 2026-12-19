## ADDED Requirements

### Requirement: Cargo workspace com exclusões
O `Cargo.toml` da raiz SHALL declarar `resolver = "2"`, `members = ["apps/api"]` e `exclude = ["crates/opus-wasm", "worker"]`. O build da API MUST NOT compilar `crates/opus-wasm` nem `worker/`.

#### Scenario: Build da API
- **WHEN** `cargo build --release -p api` roda na raiz
- **THEN** o build conclui sem compilar para `wasm32-unknown-unknown`.

### Requirement: Servidor único com fallback SPA
O Axum SHALL servir `/api/*` pelos handlers e qualquer outro caminho por `ServeDir("dist")`, com fallback para `dist/index.html`. A porta SHALL vir da variável `PORT`. No container único o app usa mesma origem e MUST NOT precisar de CORS.

#### Scenario: Rota da SPA
- **WHEN** o cliente pede `/repertorio`
- **THEN** o Axum responde `dist/index.html` com status `200`.

#### Scenario: Asset e WASM
- **WHEN** o cliente pede `/wasm/opus_encoder.wasm`
- **THEN** o Axum responde o arquivo com `Content-Type: application/wasm`.

#### Scenario: API inexistente
- **WHEN** o cliente pede `/api/nao-existe`
- **THEN** o Axum responde `404` em JSON e não devolve `index.html`.

### Requirement: Dockerfile multi-stage
O `Dockerfile` SHALL ter estágios para o front (Vite) e para a API (Rust) e um runtime mínimo que contém só o binário `api` e `dist/`, com `ca-certificates`. O `.wasm` SHALL ser copiado de `apps/web/public/wasm/`. O `.dockerignore` SHALL excluir `target/`, `node_modules/` e `.env*`.

#### Scenario: Imagem final
- **WHEN** a imagem é construída
- **THEN** ela contém `./api` e `./dist`, e não contém `node_modules`, `target` nem `.env`.

### Requirement: Ambiente local na porta 3001
O `docker-compose.yml` SHALL subir `mongo:7` e o container único, e SHALL publicar o app em `http://localhost:3001`. As variáveis `MONGODB_URI`, `SESSION_SECRET`, `REGENTE_EMAIL`, `REGENTE_PIN`, `CORALISTA_EMAIL`, `CORALISTA_PIN` e `MAX_SESSIONS_PER_ACCOUNT` (opcional) SHALL vir de `.env` na raiz, com `.env.example` versionado e sem segredo real. O deploy em nuvem MUST NOT fazer parte deste change.

#### Scenario: Subir o ambiente
- **WHEN** o dev roda `docker compose up --build`
- **THEN** `http://localhost:3001` carrega a SPA e `GET /api/auth/session` responde da mesma origem.

#### Scenario: Segredo ausente
- **WHEN** `SESSION_SECRET` está ausente ou tem menos de 32 caracteres
- **THEN** a API falha ao iniciar com mensagem que nomeia a variável.

### Requirement: URLs e origens configuráveis por ambiente
A URL pública SHALL vir de `APP_URL` e as origens extras de `CORS_ALLOWED_ORIGINS` no `.env`. O Axum SHALL expor `GET /config.json` com os valores públicos que o front precisa (como `apiBaseUrl`, vazio para mesma origem), lidos do ambiente em tempo de execução. Mudar a URL MUST exigir apenas alterar o `.env` e reiniciar o container, sem rebuild do front. `/config.json` MUST NOT conter segredo.

#### Scenario: Mudar a URL só pelo .env
- **WHEN** o dev altera `APP_URL` no `.env` e roda `docker compose up`
- **THEN** `GET /config.json` e a validação de `Origin` usam a nova URL sem rebuild da imagem.

#### Scenario: Config sem segredo
- **WHEN** o cliente pede `GET /config.json`
- **THEN** a resposta não contém `SESSION_SECRET`, PIN nem `MONGODB_URI`.

### Requirement: Remoção do runtime Next.js e do deploy Fly.io
O repositório SHALL remover `next`, `@serwist/next`, `iron-session`, `apps/web/next.config.ts`, `apps/web/fly.toml`, o Dockerfile de Next e o workflow de deploy no Fly.io.

#### Scenario: Dependências removidas
- **WHEN** `apps/web/package.json` é verificado
- **THEN** ele não lista `next`, `@serwist/next` nem `iron-session`.
