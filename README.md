# Kit de Ensaio do Coral — IPB

PWA que reúne, por música, a partitura em PDF e os áudios de cada naipe do coral, para estudar ouvindo e lendo na mesma tela. Substitui os áudios e PDFs espalhados no WhatsApp e no Google Drive.

Feito para o coral da IPB do Jardim Alvorada, mas pensado para atender vários corais.

> Documentação completa: [docs/PRD.md](docs/PRD.md) · Identidade visual: [docs/design-system.md](docs/design-system.md)

## O que o app faz

| Etapa | Entrega | Situação |
| --- | --- | --- |
| 1 — Hub de repertório | Repertório por pastas, estudo com PDF + áudio por naipe, painel do regente. Coralista entra com link + código, sem conta | Implementado (Etapa 1 + E2E) |
| 2 — Treino de afinação | Tela Treinar (voz em tempo real sobre as notas do naipe) e app de desktop para montar os treinos | Depende do teste de latência |
| 3 — Login por convite | Login Google para coralistas, convites, vários corais por pessoa | Futuro |
| 4 — Modo desafio | Trilha de músicas, XP, ofensiva e conquistas, opcional | Futuro |

## Stack

| Parte | Tecnologia |
| --- | --- |
| PWA | Next.js (React) + Tailwind CSS + Serwist (service worker) |
| Partitura | PDF.js |
| Backend | Supabase: Auth (código anônimo e Google), PostgreSQL com Row Level Security, Storage, Edge Functions, `pg_cron` |
| Treino (etapa 2) | Web Audio API + Pitchy em AudioWorklet, desenho em Canvas 2D |
| App montador (etapa 2) | .NET + Avalonia UI + SkiaSharp, cliente C# do Supabase |

Não existe API própria: o PWA e o app montador falam direto com o Supabase, e as permissões ficam nas regras de RLS do banco e do Storage.

## Estrutura do repositório

```text
.
├── apps/
│   ├── web/                # PWA Next.js (coralista e regente)
│   └── montador/           # App de desktop Avalonia (etapa 2)
├── supabase/
│   ├── migrations/         # Tabelas, políticas RLS e pg_cron
│   ├── functions/
│   │   └── validar-codigo/ # Edge Function: código do coral -> sessão anônima
│   └── seed.sql            # Coral, pastas e músicas de exemplo
├── packages/
│   └── pacote-treino/      # Tipos e validação do JSON do pacote de treino
└── docs/
    ├── PRD.md
    └── design-system.md
```

## Pré-requisitos

- Node.js 20 ou mais novo e pnpm
- [Supabase CLI](https://supabase.com/docs/guides/cli) e Docker (para rodar o Supabase local)
- .NET 10 SDK (só para o app montador, etapa 2)
- Um projeto no Google Cloud com credenciais OAuth (login do regente)

## Como rodar localmente

```bash
# 1. Dependências
pnpm install

# 2. Supabase local (banco, auth, storage)
supabase start
supabase db reset          # aplica as migrations e o seed

# 3. Variáveis de ambiente do PWA
cp apps/web/.env.example apps/web/.env.local
# preencha com os valores que o `supabase start` mostrou

# 4. PWA
pnpm --filter web dev      # http://localhost:3000
```

### Variáveis de ambiente (`apps/web/.env.local`)

| Variável | Para que serve |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública (anon) do Supabase |
| `NEXT_PUBLIC_APP_URL` | URL pública do app, usada nos links de coral e de música |

As credenciais do Google OAuth ficam no painel do Supabase (Authentication → Providers), não no `.env`. Nunca commite `.env.local` nem a `service_role` key.

## Regras do produto que afetam o código

- **Link da música é permanente.** Trocar PDF ou áudio cria um novo registro em `arquivos`, mas a URL da música não muda.
- **Código do coral só como hash.** A Edge Function `validar-codigo` compara o hash e abre uma sessão anônima ligada ao coral; trocar o código apaga essas sessões.
- **Arquivos privados.** Os buckets do Storage são privados; o app usa links assinados com validade.
- **Áudio leve.** O painel converte o áudio para AAC mono 64 kbps antes do envio. PDF até 10 MB. Limite inicial de 300 MB por coral.
- **Lixeira.** Música removida fica 30 dias em `musicas.removida_em`; um job `pg_cron` apaga o registro e os arquivos depois disso.
- **Microfone nunca sai do aparelho** (etapa 2). Pontuação do treino fica local; só o XP do Modo desafio (etapa 4) vai para a conta.

## Pacote de treino (etapa 2)

Contrato entre o app montador e a tela Treinar: um JSON versionado por música, com as notas de cada naipe em milissegundos e número MIDI. Formato completo em [docs/PRD.md](docs/PRD.md#formato-do-pacote-de-treino).

## Identidade visual

Design system "Alvorada Arcade (tons suaves)": fundo terracota fosco, cartões claros, verde IPB sálvia e dourado fosco, com as fontes Ranchers, Capriola e Reddit Mono. Tokens e regras em [docs/design-system.md](docs/design-system.md). Use sempre "Treinar", nunca "Jogar".

## Convenções

- Commits no formato [Conventional Commits](https://www.conventionalcommits.org/pt-br/) (`feat:`, `fix:`, `docs:`…).
- **Código 100% em inglês:** nomes de arquivos, classes, interfaces, métodos, DTOs, serviços, hooks e variáveis devem ser escritos em inglês (Clean Architecture + DIP em `domain/`, `application/`, `infrastructure/`, `di/`).
- **Internacionalização (i18n) obrigatória:** suporte a 3 idiomas (`pt-BR`, `en-US`, `es-ES`) em `apps/web/src/i18n/` (`useI18n`), com seletor compacto (`PT | EN | ES`) no cabeçalho.
- **Componentização Atômica React:** componentes de UI organizados em `atoms/`, `molecules/` e `organisms/` em `apps/web/src/presentation/components/`.
- Textos padrão da interface em português do Brasil, com o tom definido no design system.
- Toda tabela nova no Supabase nasce com RLS ligado e políticas na mesma migration.
