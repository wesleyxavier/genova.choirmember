# 01 — Arquitetura da API (`apps/api`)

Este documento descreve a arquitetura do backend Rust/Axum preparado para rodar em Docker local e na Vercel via runtime nativo `vercel_runtime` v2.

## 1. Clean Architecture

O código em `apps/api/src/` segue separação estrita em camadas:

| Camada | Caminho | Responsabilidade |
| --- | --- | --- |
| `domain` | `apps/api/src/domain/` | Regras de negócio puras, tipos de sessão, papéis e limites de arquivo. |
| `application` | `apps/api/src/application/` | Casos de uso, serviços (`file_service`, `credentials`), erros e ports. |
| `infrastructure` | `apps/api/src/infrastructure/` | Implementações concretas (`mongo/`, GridFS, índices, rate limit, idempotência). |
| `presentation` | `apps/api/src/presentation/` | Router Axum, handlers, extractors e middlewares (`origin_guard`, `security_headers`, `legacy_cookie`, `idempotency`). |
| `di` | `apps/api/src/di/` | Composição de dependências (`AppState`, `DataServices`, `FilesModule`). |

## 2. `Cargo.toml` Standalone

Para o projeto Vercel `genova-choirmember-api` (`rootDirectory: apps/api`), o `apps/api/Cargo.toml` deve funcionar de forma **standalone**, sem depender do workspace na raiz.

- Adicione a dependência do runtime Vercel:

```toml
vercel_runtime = { version = "2", features = ["axum"] }
```

- Declare os dois binários:
  - `api` → `src/main.rs` (usado pelo Docker e desenvolvimento local).
  - `axum` → `api/axum.rs` (entrypoint da função Serverless na Vercel).

```toml
[[bin]]
name = "api"
path = "src/main.rs"

[[bin]]
name = "axum"
path = "api/axum.rs"
```

- Mantenha `apps/api/src/lib.rs` expondo `application`, `config`, `di`, `domain`, `infrastructure` e `presentation`.
- O `src/main.rs` permanece inalterado para `docker/compose.app.yml` e execução local.

## 3. Estrutura de Arquivos na Raiz de `apps/api`

| Arquivo | Função |
| --- | --- |
| `apps/api/api/axum.rs` | Entrypoint Vercel: lê `Config::from_env()`, conecta no MongoDB, garante índices, monta o router Axum e delega para `vercel_runtime::axum`. |
| `apps/api/vercel.json` | Configura o runtime Rust/Axum e roteamento da função sem Docker. |
| `apps/api/.vercelignore` | Exclui `target/`, arquivos de teste desnecessários, `.env*` e artefatos locais do upload para build na Vercel. |

## 4. Contrato das Rotas

As rotas são montadas por `build_router_with` em `apps/api/src/presentation/router.rs`, `catalog_routes.rs` e `handlers/files.rs`.

| Método | Rota | Observação |
| --- | --- | --- |
| `GET` | `/api/health` | Status da API (`{ "status": "ok" }`). |
| `POST` | `/api/auth/login` | Autentica regente/coralista e define cookie `coral_session`. |
| `GET` | `/api/auth/session` | Retorna a sessão ativa. |
| `GET` / `POST` | `/api/auth/mode` | Consulta ou alterna modo de visualização do regente. |
| `POST` | `/api/auth/logout` | Encerra a sessão e expira o cookie. |
| `GET` / `POST` / `PATCH` | `/api/choir` | Lê ou atualiza dados do coral. |
| `GET` / `POST` / `DELETE` | `/api/notices` | Lista, cria/atualiza (idempotente) ou remove avisos. |
| `GET` / `POST` / `DELETE` | `/api/presentations` | Lista, cria/atualiza (idempotente) ou remove apresentações. |
| `GET` / `POST` | `/api/songs` | Lista ou cria/atualiza músicas (idempotente). |
| `GET` / `PATCH` / `DELETE` | `/api/songs/{id}` | Lê, atualiza ou move música para a lixeira. |
| `POST` | `/api/songs/{id}/files` | Upload multipart de PDF/áudio (idempotente, exige `Idempotency-Key`). |
| `GET` | `/api/files/{key}` | Entrega streaming do arquivo do GridFS com suporte a `Range`. |
| `GET` | `/api/storage/usage` | Retorna uso de armazenamento (limite 300 MB). |
| `POST` | `/api/trash/purge` | Remove músicas vencidas da lixeira. |
| `GET` | `/config.json` | Configuração pública para a SPA (`apiBaseUrl`, `defaultCoralSlug`). Nunca expõe segredos. |

Rotas legadas (Google Drive, Dropbox e importação antiga) não são registradas e retornam `404`.

## 5. Timeout e Diagnóstico do MongoDB

Em `apps/api/src/infrastructure/mongo/mod.rs`:

- `MONGO_TIMEOUT` é fixado em `5s` (`Duration::from_secs(5)`).
- `options.connect_timeout = Some(MONGO_TIMEOUT)`.
- `options.server_selection_timeout = Some(MONGO_TIMEOUT)`.
- Falhas de configuração, conexão ou criação de índices registram o erro real no `stderr` (`eprintln!`) e encerram com código de erro explícito. Nunca mascare falhas de conexão na inicialização.

## Referências Relacionadas

- Arquitetura do frontend: [02-arquitetura-web.md](./02-arquitetura-web.md)
- Regras Vercel e segurança: [03-regras-vercel-e-seguranca.md](./03-regras-vercel-e-seguranca.md)
- Passos de implementação: [04-implementacao.md](./04-implementacao.md)
