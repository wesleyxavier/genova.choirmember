# 03 — Regras Vercel sem Docker e Segurança

Este documento define as restrições técnicas e regras de segurança obrigatórias para a Opção B na Vercel.

## 1. Runtime Nativo (Zero Docker em Produção)

- **`genova-choirmember-api`:** roda no runtime nativo Rust da Vercel usando `vercel_runtime` v2 com feature `axum` (`api/axum.rs`).
- **`genova-choirmember-web`:** compila com Vite e entrega arquivos estáticos via CDN da Vercel.
- Docker fica restrito ao desenvolvimento local (`docker/compose.app.yml`).

## 2. Estratégia Same-Origin e Cookies

O `apps/web/vercel.json` deve declarar rewrites que encaminham `/api/:path*` e `/config.json` para a URL pública da API (`https://<projeto-api>.vercel.app`).

Com mesma origem:

- O cookie `coral_session` permanece `HttpOnly; SameSite=Lax; Secure`.
- `is_https()` na API ativa `Secure` e HSTS quando `APP_URL` começa com `https://`.
- O navegador não exige credenciais cross-site nem `SameSite=None`.

## 3. Regra Crítica de `APP_URL` e `origin_guard`

O middleware `origin_guard` valida o header `Origin` contra `APP_URL` e `CORS_ALLOWED_ORIGINS`.

- Na API (`genova-choirmember-api`), defina `APP_URL` como a **URL pública do Frontend** (`https://<projeto-web>.vercel.app`).
- Se a API precisar aceitar outra origem (domínio customizado ou preview), liste-a em `CORS_ALLOWED_ORIGINS` separada por vírgula.
- Se `APP_URL` não corresponder à origem do frontend, requisições mutáveis retornam **`403`**.

## 4. Variáveis de Ambiente (`Secret` / `sensitive`)

Cadastre todas as variáveis abaixo na Vercel como **Secret** (`sensitive`), usando **EXATAMENTE letras MAIÚSCULAS** (Linux e Rust são case-sensitive):

| Variável | Projeto | Observação |
| --- | --- | --- |
| `MONGODB_URI` | API | String de conexão do MongoDB Atlas com TLS. |
| `SESSION_SECRET` | API | Mínimo de 32 caracteres aleatórios. |
| `REGENTE_EMAIL` | API | E-mail de login do regente. |
| `REGENTE_PIN` | API | PIN de login do regente. |
| `CORALISTA_EMAIL` | API | E-mail de login do coralista. |
| `CORALISTA_PIN` | API | PIN de login do coralista. |
| `APP_URL` | API | URL pública do Frontend (`https://...`). |

Variáveis opcionais: `CORS_ALLOWED_ORIGINS`, `DEFAULT_CORAL_SLUG`, `MAX_SESSIONS_PER_ACCOUNT`, `API_BASE_URL` (vazio para same-origin).

> [!CAUTION]
> Nunca grave valores de segredos em código, logs, markdown ou commits. Nunca leia arquivos `.env*`.

## 5. MongoDB Atlas

- **TLS obrigatório** na string `MONGODB_URI` (`mongodb+srv://...`).
- **Network Access:** libere `0.0.0.0/0` para aceitar conexões das funções Serverless da Vercel (ou configure Static IP em plano pago).
- Timeout na aplicação: `connect_timeout` e `server_selection_timeout` de `5s` (`apps/api/src/infrastructure/mongo/mod.rs`).

## 6. Limites Reais da Vercel Hobby

| Recurso | Limite Vercel Hobby | Impacto no projeto |
| --- | --- | --- |
| Duração da função | `300 s` (5 min) com Fluid Compute | Suficiente para operações de catálogo e auth. |
| Payload request/response | **`4.5 MB`** | **Atenção:** uploads/downloads de PDF até `10 MB` excedem esse limite via função Serverless. |

### Evolução Futura (PDFs > 4.5 MB)

O código da API já mantém `UPLOAD_BODY_LIMIT` de `10 MB` para Docker local e isola o armazenamento atrás da interface `FileStore`. Para suportar PDFs até `10 MB` em produção na Vercel:

- Migre o armazenamento de arquivos para **Bucket Storage** com **Signed URLs** (upload/download direto entre navegador e bucket, sem passar pelo limite de `4.5 MB` da função).
- Mantenha a interface `FileStore` para trocar `GridFsFileStore` sem reescrever `file_service` ou handlers.

## 7. Proibição de Banco Direto no Browser/WASM

- **Proibido** conectar ao MongoDB diretamente pelo browser ou por módulo WASM.
- Credenciais no frontend ficam expostas no DevTools e permitem acesso irrestrito ao banco.
- Todo acesso ao banco e aos arquivos ocorre exclusivamente pelo BFF Rust (`apps/api`).

## Referências Relacionadas

- Arquitetura da API: [01-arquitetura-api.md](./01-arquitetura-api.md)
- Deploy em produção: [06-deploy-producao-vercel.md](./06-deploy-producao-vercel.md)
- Validação de segurança: [07-validacao-e-revisao.md](./07-validacao-e-revisao.md)
