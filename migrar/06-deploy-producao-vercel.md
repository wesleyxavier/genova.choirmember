# 06 — Deploy 2: Produção na Vercel (SEM Docker)

Este documento descreve a ordem obrigatória para publicar os dois projetos da Opção B na Vercel usando o mesmo repositório `genova.choirmember`.

## 1. Projetos na Vercel

Crie dois projetos conectados ao mesmo repositório Git:

| Projeto Vercel | `rootDirectory` | Framework / Builder |
| --- | --- | --- |
| `genova-choirmember-api` | `apps/api` | Rust nativo (`vercel_runtime` v2) |
| `genova-choirmember-web` | `apps/web` | Vite (`dist/`) |

Não configure Dockerfile em nenhum dos dois projetos.

## 2. Pré-requisito: MongoDB Atlas

Antes do primeiro deploy da API:

1. No MongoDB Atlas, abra **Network Access**.
2. Libere `0.0.0.0/0` (ou configure Static IP em plano pago).
3. Confirme que a `MONGODB_URI` usa TLS (`mongodb+srv://...`).

## 3. Ordem Obrigatória de Deploy

Siga esta sequência sem inverter etapas:

### Etapa 1 — Subir `genova-choirmember-api` e cadastrar envs `Secret`

1. Importe o repositório na Vercel com `rootDirectory: apps/api`.
2. Cadastre as variáveis como **Secret** (`sensitive`), todas em **MAIÚSCULAS**:
   - `MONGODB_URI`
   - `SESSION_SECRET` (mínimo 32 caracteres)
   - `REGENTE_EMAIL`
   - `REGENTE_PIN`
   - `CORALISTA_EMAIL`
   - `CORALISTA_PIN`
   - `APP_URL` (provisório se a URL do frontend ainda não existir)
3. Execute o deploy da API.
4. Verifique `/api/health` na URL gerada pela API.

### Etapa 2 — Atualizar `apps/web/vercel.json` com a URL da API

1. Anote a URL pública de produção da API (ex.: `https://genova-choirmember-api.vercel.app`).
2. Atualize os rewrites de `/api/:path*` e `/config.json` em `apps/web/vercel.json` com essa URL exata.

### Etapa 3 — Subir `genova-choirmember-web`

1. Importe o mesmo repositório na Vercel com `rootDirectory: apps/web`.
2. Confirme o build `npm run build` e output `dist`.
3. Execute o deploy do frontend.
4. Anote a URL pública de produção do Web (ex.: `https://genova-choirmember-web.vercel.app`).

### Etapa 4 — Confirmar `APP_URL` na API e fazer redeploy se mudar

1. No projeto `genova-choirmember-api`, confirme que `APP_URL` é exatamente a URL pública do projeto `genova-choirmember-web` (sem barra final desnecessária).
2. Se `APP_URL` foi alterada ou criada com valor provisório, execute **redeploy** da API.
3. Sem esse passo, o middleware `origin_guard` retorna **`403`** em requisições mutáveis.

## 4. Limpeza do Projeto Antigo

Somente após concluir e aprovar toda a validação em [07-validacao-e-revisao.md](./07-validacao-e-revisao.md):

- Desative ou remova o projeto antigo `genova-choirmember` baseado em container na Vercel.
- Não remova o projeto antigo antes dos smoke tests passarem em produção.

## Referências Relacionadas

- Regras de segurança e limites Vercel: [03-regras-vercel-e-seguranca.md](./03-regras-vercel-e-seguranca.md)
- Validação e rollback: [07-validacao-e-revisao.md](./07-validacao-e-revisao.md)
