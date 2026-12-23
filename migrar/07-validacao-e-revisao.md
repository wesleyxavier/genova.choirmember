# 07 — Validação e Revisão Final (`Gemini Helium (High)`)

Este documento define a bateria final de testes, segurança, smoke tests e rollback. Execute esta etapa com um subagente **Revisor** (`Gemini Helium (High)`) novo, **somente após finalizar toda a implementação**.

## 1. Bateria de Testes Automatizados

Execute os comandos abaixo e registre o resultado completo:

### Backend (`apps/api`)

```powershell
Set-Location apps/api
cargo test
cargo build --release --bin axum
```

### Frontend (`apps/web`)

```powershell
Set-Location apps/web
npm run build
npm test
```

- Se qualquer teste ou build falhar, corrija a causa raiz antes de aprovar o release.
- Não altere testes apenas para forçar aprovação.

## 2. Checklist de Segurança

- [ ] Cookie `coral_session` enviado com `HttpOnly; SameSite=Lax; Secure` em produção HTTPS.
- [ ] `origin_guard` bloqueia origem inválida com **`403`** (CSRF) e aceita a origem de `APP_URL`.
- [ ] Todas as envs (`MONGODB_URI`, `SESSION_SECRET`, `REGENTE_EMAIL`, `REGENTE_PIN`, `CORALISTA_EMAIL`, `CORALISTA_PIN`, `APP_URL`) cadastradas como `Secret` (`sensitive`) em MAIÚSCULAS.
- [ ] Nenhum segredo, token ou conteúdo de `.env*` presente no bundle frontend, logs, código ou docs.
- [ ] Zero ocorrências de `window.confirm`, `window.alert` ou `window.prompt` (usar modal do sistema).
- [ ] Zero resíduos de Next.js, Fly.io ou Docker de produção (`vercel.json` e `Dockerfile.api.vercel` removidos da raiz).
- [ ] Zero conexões diretas ao MongoDB no browser/WASM.

## 3. Smoke Tests

### Docker Local (`http://localhost:3001`)

- [ ] `GET http://localhost:3001/api/health` retorna `200` com `{ "status": "ok" }`.
- [ ] `GET http://localhost:3001/config.json` retorna `apiBaseUrl` e `defaultCoralSlug` sem segredos.
- [ ] Login como regente e coralista funciona e mantém sessão após reload.
- [ ] Navegação em deep link da SPA funciona após F5.

### Produção Vercel (Opção B sem Docker)

- [ ] Página inicial e assets estáticos respondem pela **CDN sem invocar a função da API**.
- [ ] `GET /config.json` retorna `apiBaseUrl: ""` (same-origin via rewrite).
- [ ] `GET /api/health` responde `200` através do proxy do projeto Web.
- [ ] Login, troca de modo e logout funcionam preservando `coral_session`.
- [ ] Deep links da SPA (refresh em rota interna) retornam `index.html` com status `200`.
- [ ] PWA instala e abre offline (shell + fontes `Inter` locais; `.wasm` fora do precache).
- [ ] Upload acima de `4.5 MB` falha de forma explícita/tratada conforme limite da Vercel Hobby (documentar pendência de Bucket Storage + Signed URLs para PDFs até `10 MB`).

## 4. Procedimento de Rollback

Se houver falha crítica após o deploy em produção:

1. **Não remova** o projeto antigo `genova-choirmember` (container) antes da validação completa.
2. Caso o problema esteja no novo projeto Web ou API:
   - Na Vercel, abra **Deployments** do projeto afetado.
   - Selecione o último deployment saudável e execute **Promote to Production** (ou **Rollback**).
3. Se o erro for de `APP_URL` / `403`, corrija a variável em `genova-choirmember-api` e execute redeploy.
4. Se o erro for de conexão MongoDB, verifique Network Access (`0.0.0.0/0`), TLS na `MONGODB_URI` e logs `stderr` da função.
5. Em último caso, redirecione o domínio público de volta para o projeto anterior estável enquanto corrige a Opção B.

## Referências Relacionadas

- Índice geral: [00-PRD-migracao.md](./00-PRD-migracao.md)
- Deploy Docker local: [05-deploy-docker-local.md](./05-deploy-docker-local.md)
- Deploy produção Vercel: [06-deploy-producao-vercel.md](./06-deploy-producao-vercel.md)
