# 04 — Implementação (Separada dos Deploys)

Este documento lista os passos atômicos para adaptar o repositório à Opção B (sem Docker em produção). **Não execute deploys nem testes nesta etapa.**

> [!IMPORTANT]
> **Regra de testes:** execute a bateria automatizada SOMENTE após finalizar toda a implementação, seguindo [07-validacao-e-revisao.md](./07-validacao-e-revisao.md).

## Checklist Atômico

Execute cada item em um subagente executor (`Gemini Helium (Medium)`) novo quando delegar tarefas:

### Passo 1 — Configurar `apps/api/Cargo.toml` standalone

- Garanta que `apps/api/Cargo.toml` resolve dependências sem depender de um workspace na raiz.
- Adicione:
  ```toml
  vercel_runtime = { version = "2", features = ["axum"] }
  ```
- Mantenha `[[bin]] name = "api" path = "src/main.rs"` para Docker/dev local.
- Adicione `[[bin]] name = "axum" path = "api/axum.rs"` para a Vercel.

### Passo 2 — Criar `apps/api/api/axum.rs`

- Leia `Config::from_env()`. Em erro, imprima no `stderr` e falhe explicitamente.
- Conecte ao MongoDB com `mongo::connect(&config.mongodb_uri).await` (timeout `5s`).
- Prepare índices com `AppState::with_mongo(config, &db).await`.
- Monte o router com `catalog_routes`, `file_routes::routes` e `build_router_with`.
- Exponha o handler compatível com `vercel_runtime::axum`.

### Passo 3 — Criar `apps/api/vercel.json`

- Configure o build nativo Rust/Axum para a função em `api/axum.rs`.
- Garanta que `/api/(.*)` e `/config.json` sejam roteados para a função Axum.
- Não inclua referências a Dockerfile.

### Passo 4 — Criar `apps/api/.vercelignore`

- Ignore `target/**` (mantendo exceções para `release`), `tests/`, `.env`, `.env.*`, `*.log` e `node_modules/`.
- Não ignore `Cargo.toml`, `Cargo.lock` (se copiado para `apps/api`), `src/` ou `api/`.

### Passo 5 — Criar `apps/web/vercel.json`

- Configure proxy same-origin via `rewrites` para a URL pública da API (substitua `SUBSTITUIR-URL-DA-API.vercel.app` no passo de deploy [06-deploy-producao-vercel.md](./06-deploy-producao-vercel.md)):
  ```json
  {
    "rewrites": [
      { "source": "/api", "destination": "https://SUBSTITUIR-URL-DA-API.vercel.app/api" },
      { "source": "/api/:path*", "destination": "https://SUBSTITUIR-URL-DA-API.vercel.app/api/:path*" },
      { "source": "/config.json", "destination": "https://SUBSTITUIR-URL-DA-API.vercel.app/config.json" },
      { "source": "/((?!assets/|wasm/|.*\\..*).*)", "destination": "/index.html" }
    ]
  }
  ```
- O último rewrite (`/((?!assets/|wasm/|.*\..*).*)`) garante o fallback SPA para deep links sem invocar a API nem capturar assets estáticos/WASM.

### Passo 6 — Remover arquivos temporários da raiz

- Remova `vercel.json` da raiz do repositório (se existir).
- Remova `Dockerfile.api.vercel` da raiz do repositório (se existir).
- Mantenha `docker/Dockerfile` e `docker/compose.app.yml` intactos para desenvolvimento local.

## O que NÃO Alterar nesta Etapa

- Não modifique `apps/api/src/main.rs` (usado pelo Docker local).
- Não altere regras de negócio em `domain/` ou `application/`.
- Não execute `git commit`, `git push` ou crie PR sem autorização explícita.
- Não rode `cargo test` ou `npm test` aqui; avance para os deploys e depois execute [07-validacao-e-revisao.md](./07-validacao-e-revisao.md).

## Próximo Passo

- Deploy local: [05-deploy-docker-local.md](./05-deploy-docker-local.md)
- Deploy produção: [06-deploy-producao-vercel.md](./06-deploy-producao-vercel.md)
