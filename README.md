# Kit de Ensaio do Coral — IPB

PWA que reúne, por música, a partitura em PDF e os áudios de cada naipe do coral, para estudar ouvindo e lendo na mesma tela. Substitui os áudios e PDFs espalhados no WhatsApp e no Google Drive.

Feito para o coral da IPB do Jardim Alvorada, mas pensado para atender vários corais.

> Documentação completa: [docs/PRD.md](docs/PRD.md) · Hierarquia: [docs/hierarquia-coral-jardim-alvorada.md](docs/hierarquia-coral-jardim-alvorada.md) · Casos de uso E2E: [docs/casos-de-uso-e2e-etapa-1.md](docs/casos-de-uso-e2e-etapa-1.md) · Fontes: [docs/fontes-coral.md](docs/fontes-coral.md) · Identidade visual: [docs/design-system.md](docs/design-system.md)

> **Mudança arquivada (2026-12-18).** O app usa MongoDB, e os arquivos (PDF e áudio) são gravados no GridFS, atrás de uma interface de storage. Google Drive e Dropbox ficam desativados por agora. Histórico: [openspec/changes/archive/2026-12-18-fix-seguranca-e-upload-com-fallback/](openspec/changes/archive/2026-12-18-fix-seguranca-e-upload-com-fallback/proposal.md).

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

### Variáveis de ambiente (`apps/web/.env.local`)

| Variável | Para que serve |
| --- | --- |
| `MONGODB_URI` | Conexão com o MongoDB (banco e GridFS) |
| `REGENTE_EMAIL` | E-mail de login da conta do regente (`POST /api/auth/login`) |
| `REGENTE_PIN` | PIN da conta do regente |
| `SESSION_SECRET` | Segredo do cookie `httpOnly` de sessão (`iron-session`), com 32 caracteres ou mais |
| `NEXT_PUBLIC_APP_URL` | URL pública do app, usada nos links de coral e de música |

Nunca commite `.env`, `.env.local`, `REGENTE_PIN`, `SESSION_SECRET` ou outra credencial.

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

## Regras do produto que afetam o código

- **Link da música é permanente.** Trocar PDF ou áudio cria um novo registro em `arquivos`, mas a URL da música não muda.
- **Login obrigatório e troca de modo.** O acesso exige sessão autenticada via `/entrar` (`POST /api/auth/login` com `REGENTE_EMAIL` e `REGENTE_PIN`). O rate limit usa `Fly-Client-IP` quando presente (com chave fixa de fallback; ignora `X-Forwarded-For`/`X-Real-IP`) e bloqueia por 1 minuto após 5 erros seguidos. O regente alterna entre modo Regente e modo Coralista sem redigitar PIN (`POST /api/auth/mode`); em modo Coralista, rotas de escrita retornam `403`.
- **Múltiplas datas e músicas soltas.** Apresentações aceitam múltiplas datas em `dates[]` (mínimo 1) e período ativo opcional (`activeFrom`/`activeUntil`, horário de Brasília até 23:59:59, calculado na leitura sem cron). Músicas com `status: "ativa"` fora de apresentações entram no download automático; músicas `"disponivel"` aparecem em `Repertório > Todas as músicas` sob demanda.
- **Arquivos privados.** PDF e áudio ficam no GridFS e saem só pelo BFF (`GET /api/files/:key`). Sem sessão retorna `401`; em modo coralista, só arquivos ativos de músicas visíveis.
- **Músicas avulsas e vínculos N:N.** Músicas nascem sempre avulsas na Biblioteca e podem ser vinculadas a múltiplas apresentações via `presentation.songs[]`, mantendo acesso de todos os naipes, `Outros` e PDFs para o coralista.
- **Áudio leve em Opus estéreo.** O painel converte áudios no navegador (Rust/WASM `opus_encoder.wasm`) para Opus estéreo com máximo `96 kbps` (músicas abaixo de `96 kbps` mantêm o kbps original; nunca mono). PDF até 10 MB. Barra de armazenamento de 300 MB.
- **Modais do sistema.** Confirmações usam `ConfirmDialogHost` (`openConfirmDialog`) no próprio app, sem `window.confirm`/`alert`/`prompt`.
- **Lixeira.** Música removida fica 30 dias, com a data de expiração em `deleteAt`. O registro e os arquivos vencidos são apagados quando o regente abre a Lixeira; não há job agendado.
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
