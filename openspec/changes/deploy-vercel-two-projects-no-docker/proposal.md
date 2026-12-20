# Proposal

## Why

O repositório `genova.choirmember` hoje é empacotado em um único container Docker (`docker/Dockerfile` + `docker/compose.app.yml`) servindo a API Rust/Axum e a SPA Vite/PWA juntas. Para publicar em produção sem gerenciar Docker nem servidores dedicados (Opção B aprovada), o monorepo precisa de deploy nativo na Vercel com dois projetos independentes (`genova-choirmember-api` e `genova-choirmember-web`), mantendo mesma origem para cookies de sessão e `origin_guard`, conectando ao MongoDB Atlas com segurança e respeitando os limites reais do plano Vercel Hobby.

## What Changes

- Publicar `apps/api` como projeto Vercel independente (`genova-choirmember-api`, `rootDirectory: apps/api`) usando o runtime nativo Rust (`vercel_runtime` v2 com `features = ["axum"]`), entrypoint `api/axum.rs` e `Cargo.toml` standalone, preservando `src/main.rs` e `docker/compose.app.yml` apenas para desenvolvimento local.
- Publicar `apps/web` como projeto Vercel independente (`genova-choirmember-web`, `rootDirectory: apps/web`) servindo a SPA/PWA Vite estática na CDN da Vercel.
- Configurar proxy de mesma origem via rewrites em `apps/web/vercel.json` (`/api/:path*` e `/config.json` -> URL pública da API) para preservar o cookie `coral_session` (`HttpOnly; SameSite=Lax; Secure`) e o `origin_guard` sem exigir CORS cross-site.
- Exigir `APP_URL` da API apontando para a URL pública do Frontend (ou listada em `CORS_ALLOWED_ORIGINS`) e configurar variáveis `Secret` (`sensitive`) em MAIÚSCULAS na Vercel: `MONGODB_URI`, `SESSION_SECRET`, `REGENTE_EMAIL`, `REGENTE_PIN`, `CORALISTA_EMAIL`, `CORALISTA_PIN`, `APP_URL`.
- Garantir resiliência e observabilidade na conexão MongoDB Atlas: TLS, liberação de rede (`0.0.0.0/0` ou Static IP), `connect_timeout` e `server_selection_timeout` de `5s`, e log real do erro no `stderr` sem vazar `MONGODB_URI`.
- Documentar os limites reais da Vercel Hobby (`300 s` de duração com Fluid Compute e `4.5 MB` de payload request/response), registrando uploads de PDF até `10 MB` como restrição conhecida nesta etapa com evolução futura via Signed URLs em Object Storage atrás de `FileStore`.
- Consolidar a documentação da migração em `./migrar/` (8 arquivos `.md` com `00-PRD-migracao.md` centralizador) sem alterar `migrar/` fora do escopo planejado.

## Capabilities

### New Capabilities
- `vercel-deployment`: Deploy nativo sem Docker do monorepo em dois projetos Vercel independentes (API Rust/Axum serverless + Web Vite SPA/PWA estática), proxy de mesma origem, configuração de variáveis secretas, conectividade MongoDB Atlas, observabilidade sem vazamento de segredos e restrições operacionais do plano Hobby.

### Modified Capabilities
<!-- Nenhuma capability existente em openspec/specs/ tem seus requisitos alterados por esta mudança. -->

## Impact

- `apps/api/`: novo entrypoint serverless `api/axum.rs`, `apps/api/vercel.json`, ajustes em `apps/api/Cargo.toml` (`vercel_runtime` v2 com `features = ["axum"]`), e melhoria de log de falha de conexão MongoDB sem vazar `MONGODB_URI` (mantendo `src/main.rs` para Docker/dev local).
- `apps/web/`: novo `apps/web/vercel.json` com rewrites de mesma origem (`/api/:path*` e `/config.json`) e fallback SPA.
- `docker/compose.app.yml`: mantido exclusivamente para desenvolvimento local.
- `./migrar/`: 8 documentos `.md` (com `00-PRD-migracao.md` centralizador) já presentes como referência documental de migração (não modificados durante o planejamento).
- Projetos na Vercel: `genova-choirmember-api` e `genova-choirmember-web`, com variáveis `Secret` (`sensitive`) configuradas em MAIÚSCULAS.
- MongoDB Atlas: cluster com TLS e regra de Network Access (`0.0.0.0/0` ou Static IP).
