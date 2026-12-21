# Kit de Ensaio do Coral — IPB

PWA que reúne, por música, a partitura em PDF e os áudios de cada naipe do coral, para estudar ouvindo e lendo na mesma tela. Substitui os áudios e PDFs espalhados no WhatsApp e no Google Drive.

Feito para o coral da IPB do Jardim Alvorada, mas pensado para atender vários corais.

> Documentação completa: [docs/PRD.md](docs/PRD.md) · Hierarquia: [docs/hierarquia-coral-jardim-alvorada.md](docs/hierarquia-coral-jardim-alvorada.md) · Casos de uso E2E: [docs/casos-de-uso-e2e-etapa-1.md](docs/casos-de-uso-e2e-etapa-1.md) · Fontes: [docs/fontes-coral.md](docs/fontes-coral.md) · Identidade visual: [docs/design-system.md](docs/design-system.md)

> **Decisão vigente (2026-12-20).** Catálogo em **Supabase PostgreSQL** (`SQLx` + migrations em `apps/api/migrations/`); sessões, rate limit e idempotência no **MongoDB**; arquivos (PDF e áudio AAC `.m4a`, limite único de **4,5 MB**) enviados e baixados direto no **Vercel Blob** privado (`apps/blob-emulator/` em dev local); manutenção via `pg_cron` + `pg_net` (`POST /api/cron/heartbeat` e `POST /api/cron/cleanup`). Histórico e specs: [openspec/changes/direct-blob-upload-and-postgres-catalog/](openspec/changes/direct-blob-upload-and-postgres-catalog/design.md).

## O que o app faz

| Etapa | Entrega | Situação |
| --- | --- | --- |
| 1 — Hub de repertório | Repertório por pastas, estudo com PDF + áudio por naipe, painel do regente, login obrigatório (`/entrar`), múltiplas datas e músicas soltas | Implementado (Etapa 1 + PRD v7 + E2E) |
| 2 — Treino de afinação | Tela Treinar (voz em tempo real sobre as notas do naipe) e app de desktop para montar os treinos | Depende do teste de latência |
| 3 — Login por convite | Login Google para coralistas, convites, vários corais por pessoa | Futuro |
| 4 — Modo desafio | Trilha de músicas, XP, ofensiva e conquistas, opcional | Futuro |

## Stack

| Parte | Tecnologia |
| --- | --- |
| PWA | Next.js (React) + Tailwind CSS + Serwist (service worker) |
| Partitura | PDF.js |
| Backend | BFF em Route Handlers do Next.js, MongoDB, arquivos em MongoDB GridFS, autenticação `iron-session` (`role` e `mode`) |
| Treino (etapa 2) | Web Audio API + Pitchy em AudioWorklet, desenho em Canvas 2D |
| App montador (etapa 2) | .NET + Avalonia UI + SkiaSharp |

O PWA fala com a API própria em `apps/web/src/app/api/`. As permissões são checadas no servidor, pela sessão do regente.

## Estrutura do repositório

```text
.
├── apps/web/src/
│   ├── app/                # Entrypoints Next.js (páginas, api/*, layout, sw.ts, fonts/)
│   ├── client/             # Código exclusivo do frontend (presentation, application, di, infrastructure, i18n, components)
│   ├── server/             # Código exclusivo do servidor (auth, domain, application, infrastructure, presentation, di)
│   ├── shared/             # Compartilhado entre front e servidor (domain, types)
│   └── middleware.ts       # Guarda de sessão exigida pelo Next.js
├── apps/web/public/wasm/   # Binário WebAssembly compilado (opus_encoder.wasm)
├── crates/opus-wasm/       # Encoder Rust/C libopus → WebAssembly (build via Docker)
├── docker-compose.yml      # MongoDB local
└── docs/
    ├── PRD.md
    └── design-system.md
```

## Pré-requisitos

- Node.js 20 ou mais novo e pnpm
- Docker (para rodar o MongoDB local)
- .NET 10 SDK (só para o app montador, etapa 2)

## Como rodar localmente

```bash
# 1. Dependências
pnpm install

# 2. MongoDB local (banco e arquivos)
docker compose up -d mongo

# 3. Variáveis de ambiente do PWA
cp apps/web/.env.example apps/web/.env.local
# preencha REGENTE_EMAIL, REGENTE_PIN e SESSION_SECRET

# 4. PWA
pnpm --filter web dev      # http://localhost:3000
```

### Variáveis de ambiente (`apps/api` na Vercel e `apps/api/.env.local` local)

| Variável | Onde | Para que serve |
| --- | --- | --- |
| `SESSION_SECRET` | Prod + Local | Segredo de sessão (`32+` caracteres) |
| `MONGODB_URI` | Prod + Local | MongoDB (sessões, rate limit e idempotência) |
| `CATALOG_STORE` | Prod + Local | `postgres` (padrão quando `DATABASE_URL` está definida), `mongo` ou `memory` |
| `DATABASE_URL` | Prod + Local | Supabase **Session Pooler (porta `5432`)** ou Postgres local |
| `FILE_STORE` | Prod + Local | `blob` (Vercel Blob privado), `local` (`apps/blob-emulator/`) ou `memory` |
| `BLOB_READ_WRITE_TOKEN` | Prod | Token do store privado na Vercel (`store_...`) |
| `BLOB_EMULATOR_URL` | Local | URL do `apps/blob-emulator/` (ex.: `http://localhost:4010`) |
| `CRON_SECRET` | Prod + Vault + Local | Segredo Bearer de `POST /api/cron/heartbeat` e `POST /api/cron/cleanup` (`503` se ausente) |
| `APP_URL` | Prod + Local | URL pública do frontend (`https://...` habilita `Secure` e libera `origin_guard`) |
| `REGENTE_EMAIL` / `REGENTE_PIN` | Prod + Local | Credenciais do regente |
| `CORALISTA_EMAIL` / `CORALISTA_PIN` | Opcional | Credenciais do coralista |
| `APPWRITE_ENDPOINT` | Opcional (Prod + Local) | Endpoint do projeto Appwrite (ex.: `https://<regiao>.cloud.appwrite.io/v1`) para login Google |
| `APPWRITE_PROJECT_ID` | Opcional (Prod + Local) | Project ID do Appwrite (exposto em `GET /config.json` como `socialAuth`) |
| `APPWRITE_KEEPALIVE_API_KEY` | Opcional (Prod) | API Key `users.read` para ping anti-pausa a cada `96h` no `POST /api/cron/heartbeat` |
| `APPWRITE_VERIFY_TIMEOUT_SECS` | Opcional | Timeout de verificação JWT/keepalive no Appwrite (padrão `5` s) |

Nunca commite `.env`, `.env.local`, `REGENTE_PIN`, `SESSION_SECRET`, `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN` ou `DATABASE_URL`.

## Testes automatizados (unitários + E2E paralelo com Testcontainers)

```bash
# Testes unitários (Vitest)
pnpm --filter web test

# Testes E2E em paralelo (Docker obrigatório para Testcontainers mongo:7)
pnpm --filter web test:e2e

# Reaproveitar build .next-e2e e ajustar paralelismo/porta
E2E_SKIP_BUILD=1 E2E_WORKERS=2 pnpm --filter web test:e2e
```

O runner [`apps/web/e2e/support/run-e2e.mjs`](apps/web/e2e/support/run-e2e.mjs) sobe um único container descartável `mongo:7` via `@testcontainers/mongodb`, compila o app em `.next-e2e` e inicia um processo `next start` + banco isolado por `TEST_PARALLEL_INDEX` (`playwright.config.ts`).

| Variável do runner E2E | Padrão | Para que serve |
| --- | --- | --- |
| `E2E_WORKERS` | `4` | Quantidade de workers Playwright, portas e bancos paralelos |
| `E2E_BASE_PORT` | `3061` | Porta inicial usada pelos servidores `next start` paralelos |
| `E2E_SKIP_BUILD` | vazio | Quando `1`, pula o `next build` em `.next-e2e` |

## Cache de leitura (SWR em IndexedDB)

As telas leem primeiro do IndexedDB e revalidam na rede em segundo plano (stale-while-revalidate), sem bloquear a tela.

- **Snapshot por consulta:** banco `choirmember_db_v1` (versão 2), store `snapshots`, chave `<visão>:<recurso>:<parâmetros>` (visão `conductor` ou `chorister`). A visão coralista nunca lê o snapshot do regente.
- **TTL de 30 s:** com cache mais novo que 30 s a tela não faz requisição. Com cache mais velho, mostra o cache e revalida. Toda revalidação usa `cache: "no-store"`.
- **Indicadores:** barra fina verde sob o cabeçalho (`RefreshBar`) enquanto revalida; esqueleto só no primeiro acesso (sem cache); alerta "Tela atualizada" por 3 s (`UpdatedAlert`) quando a rede responde a uma tela que mostrava o cache.
- **Falhas:** com cache, falha de rede ou `401` mantêm o cache sem mostrar erro (o `401` abre o modal de PIN). Sem cache, a tela mostra o estado de erro com "Tentar de novo".
- **Gravações:** depois que a API confirma, o app atualiza os snapshots do regente com o dado que ele já tem e avisa as telas abertas, sem `GET` (`publishCatalogChange`). Criação, lixeira (`deleteAt`) e arquivos usam a entidade devolvida pela API, a única fonte de `id`, valores padrão, data de lixeira e chave de armazenamento.
- **Logout e sessão expirada não apagam o cache.** O cache antigo do `localStorage` (`choirmember_v3_cache_*`) é apagado no primeiro start.
- **Código:** `apps/web/src/infrastructure/cache/` (`swr-reader`, `catalog-sync`), `infrastructure/db/snapshot-store.ts`, repositórios `Http*` em `infrastructure/db/`, hooks `useSwr` e `useCatalog` em `presentation/hooks/`.
- **Testes:** `pnpm --filter web test` (unitários) e `npx playwright test e2e/swr-cache.spec.ts` em `apps/web/` (E2E sem backend, com a API simulada por `page.route`).

## Regras do produto que afetam o código

- **Link da música é permanente.** Trocar PDF ou áudio cria um novo registro em `arquivos`, mas a URL da música não muda.
- **Login obrigatório e troca de modo.** O acesso exige sessão autenticada via `/entrar` (`POST /api/auth/login` com `REGENTE_EMAIL` e `REGENTE_PIN`) ou, quando configurado, login Google opcional via Appwrite (`/entrar/callback` → `POST /api/auth/social` com `coral_session`). A allowlist de e-mails é gerenciada pelo regente em `/gerenciar/membros` (`GET/POST/PATCH/DELETE /api/members*`, sem cache IndexedDB e com proteção do último regente). O rate limit usa `Fly-Client-IP` quando presente (com chave fixa de fallback; ignora `X-Forwarded-For`/`X-Real-IP`) e bloqueia por 1 minuto após 5 erros seguidos. O regente alterna entre modo Regente e modo Coralista sem redigitar PIN (`POST /api/auth/mode`); em modo Coralista, rotas de escrita retornam `403`.
- **Múltiplas datas e músicas soltas.** Apresentações aceitam múltiplas datas em `dates[]` (mínimo 1) e período ativo opcional (`activeFrom`/`activeUntil`, horário de Brasília até 23:59:59, calculado na leitura sem cron). Músicas com `status: "ativa"` fora de apresentações entram no download automático; músicas `"disponivel"` aparecem em `Repertório > Todas as músicas` sob demanda.
- **Arquivos privados (Vercel Blob direto).** Upload em 3 passos (`POST /api/songs/{id}/files/authorize` → `PUT` direto ao bucket → `POST /api/songs/{id}/files/confirm` com `Idempotency-Key`), download por URL assinada (`GET /api/files/{key}/url` com `Range` 206) e exclusão idempotente (`DELETE /api/songs/{id}/files/{fileId}`). Sem sessão retorna `401`; em modo coralista, arquivo bloqueado e chave inexistente respondem `401` igualmente.
- **Músicas avulsas e vínculos N:N.** Músicas nascem sempre avulsas na Biblioteca e podem ser vinculadas a múltiplas apresentações via `presentation.songs[]`, mantendo acesso de todos os naipes, `Outros` e PDFs para o coralista.
- **Áudio leve em AAC-LC `.m4a` estéreo.** O painel converte áudios no navegador (`crates/aac-wasm/` → `apps/web/public/wasm/aac_encoder.wasm`, `rusty_aac` `2.3.1`, 223 KB) para `.m4a` (`audio/mp4`) estéreo entre `32 kbps` e `96 kbps` (nunca mono). Limite único de **4,5 MB** (`4.718.592` bytes) para PDF e áudio. Barra de armazenamento informativa de 300 MB.
- **Modais do sistema.** Confirmações usam `ConfirmDialogHost` (`openConfirmDialog`) no próprio app, sem `window.confirm`/`alert`/`prompt`.
- **Lixeira e cron de manutenção.** Música removida fica 30 dias (`deleteAt`). O cron diário (`pg_cron` + `pg_net` às `03:00 BRT` / `0 6 * * *` UTC, script em `apps/api/supabase/pg_cron_schedule.sql`) chama `POST /api/cron/heartbeat` (`cron_runs`, incluindo keepalive opcional `appwrite_keepalive` a cada `96h`) e `POST /api/cron/cleanup` (sessões expiradas no MongoDB, lixeira vencida no PostgreSQL + objetos no Blob, e uploads pendentes órfãos > 24 h). Em dev local, use `scripts/run-cron-local.ps1`.
- **Microfone nunca sai do aparelho** (etapa 2). Pontuação do treino fica local; só o XP do Modo desafio (etapa 4) vai para a conta.

## Pacote de treino (etapa 2)

Contrato entre o app montador e a tela Treinar: um JSON versionado por música, com as notas de cada naipe em milissegundos e número MIDI. Formato completo em [docs/PRD.md](docs/PRD.md#formato-do-pacote-de-treino).

## Identidade visual

Identidade visual **Estilo B**: fundo claro (`#F6F7F6`), cartões brancos (`#FFFFFF`), verde IPB (`#2F7D5B` / `#1F6B4A`), tipografia `Inter` com logo vetorial em `Fredoka One` (ver [docs/PRD.md](docs/PRD.md)). Use sempre "Treinar", nunca "Jogar".

## Convenções

- Commits no formato [Conventional Commits](https://www.conventionalcommits.org/pt-br/) (`feat:`, `fix:`, `docs:`…).
- **Código 100% em inglês:** nomes de arquivos, classes, interfaces, métodos, DTOs, serviços, hooks e variáveis devem ser escritos em inglês (Clean Architecture + DIP separados em `src/client/`, `src/server/` e `src/shared/`).
- **Internacionalização (i18n) obrigatória:** suporte a 3 idiomas (`pt-BR`, `en-US`, `es-ES`) em `apps/web/src/client/i18n/` (`useI18n`), com seletor compacto (`PT | EN | ES`) no cabeçalho.
- **Componentização Atômica React:** componentes de UI organizados em `atoms/`, `molecules/` e `organisms/` em `apps/web/src/client/presentation/components/`.
- Textos padrão da interface em português do Brasil, com o tom definido no design system.
