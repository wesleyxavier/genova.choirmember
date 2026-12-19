## Context

- `IStorageGateway` existe, mas trabalha por caminho de pasta (`list`, `createFolder`), modelo do Drive e do Dropbox.
- A importação anterior só enviava metadados e substituía o array `files`; `uploadBlobToStorage` devolvia sucesso mesmo em falha.
- O dono do projeto decidiu manter MongoDB + GridFS atrás de interface (`IFileStore`), manter o player/PDF/offline do 7A funcionando, concluir o Dashboard 7C fiel ao HTML de referência, documentar o runner E2E paralelo com Testcontainers (`7D`) e aplicar o PRD v7 (`docs/PRD.md`).

## Goals / Non-Goals

**Goals:**
- Upload, download, importação local e exclusão definitiva sobre GridFS atrás de `IFileStore`.
- Player, abertura de PDF, `Range` 206 e cache offline funcionando com sessão autenticada.
- Login obrigatório (`/entrar`) com `REGENTE_EMAIL` + `REGENTE_PIN`, alternância de modo na sessão (`conductor`/`chorister`), `401` sem sessão e `403` escrita em modo coralista.
- Apresentações com múltiplas datas (`dates[]`), período ativo (`activeFrom`/`activeUntil`) calculado na leitura (sem cron), e músicas liberadas soltas (`R3b`, `status: "disponivel" | "ativa"`).
- Dashboard 7C e identidade visual Estilo B (PRD v7 seção 5) em todas as telas da Etapa 1.
- Suíte Vitest + Playwright em paralelo (Testcontainers `mongo:7`) verde.

**Non-Goals:** deploy no Fly, MongoDB em produção, reativar Drive/Dropbox, contas individuais de coralista (Etapa 4), Treino de afinação (Etapa 3), Modo desafio (Etapa 5).

## Decisions

### D1. Interface nova por chave opaca
```ts
interface IFileStore {
  put(input: { content: Uint8Array; fileName: string; mimeType: string }): Promise<{ key: string; size: number }>;
  get(key: string): Promise<{ content: Uint8Array; fileName: string; mimeType: string } | null>;
  openStream?(key: string, range?: { start: number; end: number }): Promise<...>;
  delete(key: string): Promise<void>; // idempotente
}
```
GridFS implementa `IFileStore` em `server/infrastructure/storage/gridfs-file.store.ts`. `IStorageGateway` e gateways de Drive/Dropbox permanecem sem uso.

### D2. Camadas
- `server/domain/interfaces/`: `IFileStore`, repositório de músicas, `IStorageUsage`.
- `server/application/use-cases/files/`: `AttachSongFile`, `GetSongFile`, `PurgeSong`.
- `server/infrastructure/storage/gridfs-file.store.ts`: única classe que conhece `GridFSBucket`.
- `server/di/`: único lugar que escolhe a implementação.
- `app/api/**`: sessão/modo, validação de entrada, chamada ao use case/repositório, status HTTP.

### D3. Vínculo atômico no servidor
`POST /api/songs/:id/files` grava o arquivo e atualiza `songs.files` numa operação atômica do Mongo. `POST /api/songs` ignora `files` em atualização.

### D4. Substituição mantém o anterior inativo
O arquivo anterior do mesmo naipe fica com `active: false` e só sai do GridFS na exclusão definitiva.

### D5. Importação local com staging no IndexedDB
O conteúdo fica no IndexedDB até o BFF confirmar o arquivo, com idempotência por id estável do arquivo no job ("Tentar de novo").

### D6. Provedores externos desativados nas rotas e na UI
`/api/drive/*`, `/api/import/google-drive` e `/api/storage/*` (exceto `/api/storage/usage`) respondem 404 e a UI não oferece Drive nem Dropbox.

### D7. Rate limit por `Fly-Client-IP` com fallback para chave fixa do servidor
`getClientIp(request)` lê exclusivamente `Fly-Client-IP` (nunca `X-Forwarded-For` nem `X-Real-IP`). Quando o header do proxy não existe (dev/testes locais), usa chave fixa do servidor (`"pin-rate-limit"`), garantindo que cabeçalhos forjados nunca burlem o bloqueio de 5 erros por 1 minuto no MongoDB (`rateLimits`).

### D8. Login obrigatório (`/entrar`) e modos na sessão
- `REGENTE_EMAIL` (case-insensitive, trimmed) e `REGENTE_PIN` (comparado com `crypto.timingSafeEqual`) ficam somente no servidor (`regente.ts`). Se algum estiver ausente, nenhum login é aceito e o servidor registra erro no log.
- `POST /api/auth/login` valida credenciais, cria cookie `httpOnly`, `SameSite=Lax`, `Secure` em produção (`iron-session`, 7 dias) com `{ role: "conductor", mode: "conductor" }`. Erro de e-mail ou PIN devolve a mesma mensagem genérica (`401`).
- `GET /api/auth/session` informa `{ authenticated, role, mode }` (`200` com `authenticated: false` ou dados da sessão; nunca expõe credenciais).
- `POST /api/auth/mode` (exige sessão com `role === "conductor"`) alterna `mode` entre `"conductor"` e `"chorister"`; se não for regente retorna `403`.
- `POST /api/auth/logout` limpa o cookie.
- **Proteção no servidor:**
  - `requireSession(request)` retorna `401` se não houver sessão válida (incluindo rotas de leitura `GET /api/choir`, `GET /api/songs`, `GET /api/presentations`, `GET /api/notices`, `GET /api/files/:key`). Cookie adulterado ou com segredo inválido retorna `401`, nunca `500`.
  - `requireConductorSession(request)` retorna `401` sem sessão e **`403`** quando `session.role !== "conductor"` ou `session.mode !== "conductor"` (modo coralista não grava nada).
  - Na camada de páginas/UI, qualquer rota acessada sem sessão redireciona para `/entrar?next=<path>` (e nunca renderiza conteúdo protegido). Quando um regente está em `mode === "chorister"` e acessa rota exclusiva de regente (ex.: `/biblioteca`, `/configuracoes`, `/lixeira`, `/importar`, `/gerenciar`), redireciona para `/` (Início do coralista).

### D9. Apresentações (múltiplas datas + período ativo) e Músicas liberadas soltas (`R3b`)
- `Presentation.dates: string[]` (array ordenado e sem repetição de datas `YYYY-MM-DD`, mínimo 1 data obrigatória; mantém `date?: string | null` derivado como a primeira/próxima data para compatibilidade com documentos existentes). Remoção da última data bloqueia salvamento.
- `Presentation.activeFrom?: string | null` e `activeUntil?: string | null` (`YYYY-MM-DD`), com `activeUntil` valendo até `23:59:59` no fuso `America/Sao_Paulo` (horário do servidor, sem cron). `activeUntil < activeFrom` bloqueia salvamento; `activeUntil` passado exibe aviso não bloqueante.
- `Song.status`: `"rascunho" | "disponivel" | "ativa" | "arquivada"`, com `activeFrom?: string | null` e `activeUntil?: string | null` opcionais para músicas avulsas liberadas.
- Regra **ativo agora** (calculada na leitura no servidor): apresentação `published === true && status === "publicada"` dentro de `[activeFrom, activeUntil]`; ou música solta `status === "ativa"` dentro de `[activeFrom, activeUntil]`. Apresentações futuras exibem `"Agendada para dd/mm"` para o regente e ficam ocultas para o coralista.
- **Músicas disponíveis (`disponivel`):** músicas não rascunho, não arquivadas e fora da Lixeira aparecem em `Repertório > Todas as músicas` para o coralista, sem download automático (baixam ao clicar).
- **Músicas liberadas soltas (`R3b`):** seção em `/apresentacoes` onde o regente libera/retira músicas da Biblioteca com período ativo opcional.

### D10. Dashboard 7C, C1, C6 e Estilo B (PRD v7 seção 5)
- **Identidade visual Estilo B:** Inter no app (`Inter-Variable.ttf`), Fredoka One apenas nos paths SVG do logo, licenças `OFL-Inter.txt` e `OFL-FredokaOne.txt` em `apps/web/src/app/fonts/`. Sem laranja, dourado ou âmbar (chips de "falta material" e badges `Em preparação` em cinza `#F1F2F1`/`#4B5563` ou verde claro `#EAF4EE`/`#1F6B4A`).
- **Card verde do coralista (`HomeChoristerCards.tsx`):** texto `Próxima apresentação` legível sobre `#2F7D5B` (branco/verde-claro `#D7E5DC`, nunca verde sobre verde), sem botão destacado `Ver as músicas` — o card inteiro é o link conforme HTML de referência (ou texto simples discreto sem caixa de botão).
- **Card Armazenamento (`HomeConductorAside.tsx`):** exibe barra de progresso sobre limite de 300 MB (`Math.min(100, Math.round((totalBytes / (300 * 1024 * 1024)) * 100))%`) e texto de uso.
- **Configurações:** remove menção a provedor de armazenamento global; exibe nomes dos idiomas `Português (Brasil)`, `English`, `Español`.
- **C1 (`/bem-vindo`):** exibido apenas após login na primeira troca para o modo coralista no aparelho; escolhe apenas o naipe (ou "Ainda não sei"), sem campo de nome (nome vem da conta/Configurações).
- **C6 (Menu do avatar no modo coralista):** exibe nome e naipe atual com troca rápida (`/bem-vindo`), alternância de modo Regente/Coralista (visível só quando `role === "conductor"`), seletor de idioma (`Português (Brasil)`, `English`, `Español`) e Sair (`POST /api/auth/logout` -> `/entrar`).

### D11. E2E paralelo com Testcontainers
`apps/web/e2e/support/run-e2e.mjs` sobe um container `mongo:7` via `@testcontainers/mongodb` e um processo `next start` por worker, com porta e database isolados por `TEST_PARALLEL_INDEX`. Documentado em `README.md` e `AGENTS.md`.

### D12. Separação estrutural `client/`, `server/` e `shared/` (7F)
Para isolar fronteiras entre browser, BFF/Node e código compartilhado sem violar as convenções obrigatórias do Next.js App Router:
- `apps/web/src/shared/`: `domain/` e `types/`.
- `apps/web/src/client/`: `presentation/`, `application/`, `di/`, `infrastructure/`, `i18n/` e `components/IconsSvg.tsx`.
- `apps/web/src/server/auth/`: `regente.ts`, `regente.spec.ts` e `session-edge.ts` (antes em `src/lib/auth/`).
- `apps/web/src/app/` e `apps/web/src/middleware.ts`: mantidos nos caminhos exigidos pelo Next.js, contendo apenas rotas de UI (`page.tsx`, `layout.tsx`, `globals.css`, `manifest.ts`, `sw.ts`, `fonts/`) e Route Handlers (`src/app/api/*`) que delegam para `@/server/*`.
- Todos os imports e `vi.mock(...)` usam os aliases `@/shared/*`, `@/client/*` e `@/server/*`.

## Risks / Trade-offs

- [Login obrigatório muda comportamento das rotas de leitura de 200 para 401 sem cookie] → atualizar todos os testes unitários e E2E (`prd-v3-etapa1.spec.ts`, `security.spec.ts`, `chorister-playback.spec.ts`, etc.) para autenticar via `/api/auth/login` ou `/entrar` antes de alternar para modo coralista.
- [Documentos legados com `date` único ou `status: "ativa"` sem `dates[]`] → normalizar na leitura (`dates: doc.dates?.length ? doc.dates : doc.date ? [doc.date] : []`) sem quebrar dados existentes.
- [Serviço de SW offline (`PLAY-07`) com login obrigatório] → sessão em cookie `httpOnly` persiste offline; páginas protegidas em cache pelo Serwist continuam abrindo offline enquanto o cookie existir.
