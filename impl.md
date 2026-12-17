# Plano de Implementação — Migração MongoDB + Google Drive + Rust WASM Opus + PIN Regente

> OpenSpec associada: `openspec/changes/migracao-mongodb-drive-pin/`

## Decisões de Arquitetura Fechadas (Itens 1 a 8)

- **Banco de dados:** MongoDB (Atlas em produção, Docker em desenvolvimento local) via Route Handlers server-side (`MONGODB_URI`, `MongoClient` em variável global). Coleções: `songs` (com `assets` embutido: original e versão Opus lado a lado), `presentations` (lista e ordem de músicas embutida), `notices`, `importJobs`, `rateLimits` (TTL). Todos os documentos incluem `choirId`.
- **Storage de arquivos:** Google Drive atrás de uma interface `StorageProvider` (com implementação fake em disco para dev offline e testes E2E). Pasta de destino `"Kit de Ensaio"` criada pelo app no Drive. O arquivo original continua intacto na origem. **Não há Cloudflare R2 e o Dropbox sai do escopo.**
- **Acesso público por link (Item 1):** **Sim** — arquivos no Drive compartilhados como *"qualquer pessoa com o link"* + chave de API pública do navegador restrita por **HTTP referrer** e apenas à **Google Drive API**.
- **Download e reprodução (sem cenários 3 e 6):** baixar o arquivo inteiro com barra de progresso para o IndexedDB e tocar do arquivo local (`Blob` / Object URL). Não usar Media Source nem Service Worker dividindo o fluxo (a menos que a Etapa 0 prove viabilidade segura no iPhone).
- **Conversão de áudio (Item 3):** **Opus** — **64 kbps mono** para os naipes e **96 kbps estéreo** para Playback e Completa (validar de ouvido com arquivos reais do coral). Entrada MP3/M4A/WAV decodificada pelo navegador via `AudioContext.decodeAudioData`; codificação Opus em **Rust WebAssembly (`libopus` → WASM)**. Decoder WASM só entra se a Etapa 0 mostrar aparelho sem suporte nativo a Opus. PDFs seguem sem conversão.
- **Escopos Google Drive (Item 4):** `drive.file` para gravar na pasta `"Kit de Ensaio"` e `drive.readonly` para navegar pastas de origem. Publicar o app como *"Em produção"* no Google Cloud Console para evitar expiração de 7 dias do `refresh_token`.
- **Autenticação e Rate Limit (Item 5):**
  - **Coralista:** acesso aberto (sem login e sem código), somente leitura; escolha de naipe salva localmente no aparelho.
  - **Regente:** troca de modo no menu do avatar com PIN (`REGENTE_PIN`), isolado em `apps/web/src/lib/auth/regente.ts`. Comparação com `crypto.timingSafeEqual`, **rate limit por IP no MongoDB com índice TTL** (5 erros = bloqueio de 1 min) e sessão em cookie `httpOnly`, `Secure`, `SameSite=Lax` (7 dias) usando **`iron-session`** (`SESSION_SECRET`).
- **Dados e Limites (Itens 6 e 7):** começar do zero (sem migração de dados de teste). Manter limite de **10 MB para PDF**; remover limite de 300 MB por coral (exibir apenas o uso atual).
- **Lixeira (Item 8):** sem cron no servidor e sem índice TTL apagando o documento sozinho. O MongoDB guarda `deleteAt` (+30 dias). Quando o **regente** abre o app online (via Service Worker / checagem no cliente em qualquer dispositivo autenticado como regente), o app detecta itens com `deleteAt <= agora`, aciona a exclusão no Google Drive e depois remove o documento no MongoDB. Se passar do prazo offline, exclui assim que o regente entrar online.
- **Offline e PWA:** arquivos baixados no IndexedDB; Serwist para o app shell.
- **Segurança:** nenhum segredo com prefixo `NEXT_PUBLIC_` (exceto a chave de API do Drive restrita por referrer); `.env.local` fora do Git; `.env.example` apenas com os nomes das variáveis.

---

## Fluxo de Download Simples com Progresso e Cache Local

### Estados de um áudio/PDF no aparelho

| Estado | O que existe no aparelho | O que acontece no play / abertura |
| ------ | ------------------------ | --------------------------------- |
| `not_downloaded` | Nada | Inicia o download completo com barra de progresso e salva no IndexedDB |
| `downloading` | Download em andamento | Exibe progresso até concluir e então libera/inicia reprodução |
| `interrupted` | Parte dos bytes, sem conexão ativa | Retoma com `Range: bytes=X-` quando a conexão voltar |
| `downloaded` | Arquivo completo e validado | Toca/abre do arquivo local, sem rede (funciona em modo avião) |
| `outdated` | Arquivo completo de versão antiga | Baixa a versão nova; a antiga só é apagada depois que a nova termina |

### Cenários cobertos

1. **Primeiro play com internet:** consulta IndexedDB → baixa completo do Drive (`files/{id}?alt=media`) mostrando progresso → valida tamanho → marca `downloaded` → toca localmente.
2. **Play já baixado:** encontra `downloaded` na versão atual → toca do IndexedDB sem requisição de rede.
3. **Pausa/navegação durante download:** o download continua em segundo plano até concluir; se fechar o app, fica `interrupted`.
4. **Queda de conexão no meio:** mantém bytes parciais como `interrupted` e retoma via `Range` ao reconectar.
5. **Troca do arquivo pelo regente:** nova versão no MongoDB marca local como `outdated`; versão antiga só é removida após conclusão da nova.
6. **Sem internet e sem arquivo:** exibe aviso claro de que o primeiro download exige internet.

*(Cenários antigos 3 e 6 — streaming simultâneo durante download e seek em trecho não baixado — removidos conforme decisão.)*

---

## Rotas de API (`apps/web/src/app/api/`)

| Rota | Método | Acesso | Responsabilidade |
| ---- | ------ | ------ | ---------------- |
| `/api/auth/pin` | `POST` | Público (rate limit MongoDB TTL) | Valida `REGENTE_PIN` com `timingSafeEqual` e grava sessão `iron-session`. |
| `/api/auth/pin` | `GET` | Público | Retorna `{ isConductor: boolean }` a partir do cookie. |
| `/api/auth/logout` | `POST` | Público | Destrói o cookie de sessão do regente. |
| `/api/songs` | `GET` | Público | Lista músicas de `choirId` com IDs, versões e tamanhos no Drive (oculta lixeira para coralista). |
| `/api/songs` | `POST` | Regente | Cria ou atualiza música (`songs` com `assets` embutido: original + Opus). |
| `/api/songs/[id]` | `DELETE` | Regente | Move para lixeira (`deleteAt` + 30 dias) ou executa exclusão permanente (Drive + MongoDB) quando `?permanent=true`. |
| `/api/presentations` | `GET` | Público | Lista apresentações e ordem das músicas. |
| `/api/presentations` | `POST` | Regente | Cria ou atualiza apresentação e músicas ordenadas. |
| `/api/notices` | `GET` | Público | Lista avisos (`notices`) do coral. |
| `/api/notices` | `POST` | Regente | Cria, atualiza ou remove aviso. |
| `/api/import/google-drive` | `POST` | Regente | Cria `importJobs`, copia arquivos ORIGINAIS para `"Kit de Ensaio"` no Drive e grava `songs.assets`. |
| `/api/storage/list`, `/api/storage/folder`, `/api/storage/download` | `GET`/`POST` | Regente | Navegação (`drive.readonly`) e manipulação na pasta `"Kit de Ensaio"` (`drive.file`). |
| `/api/storage/dropbox/upload` | — | — | Removida do escopo. |

---

## Arquivos Afetados e Novos em `apps/web/src/` e `crates/`

### Novos arquivos
- `apps/web/src/lib/auth/regente.ts` — `iron-session`, validação de PIN (`timingSafeEqual`), rate limit por IP no MongoDB e `requireConductorSession()`.
- `apps/web/src/server/infrastructure/db/mongodb.client.ts` — `MongoClient` global e índices (`choirId`, `rateLimits` TTL).
- `apps/web/src/server/infrastructure/db/mongodb-song.repository.ts`, `mongodb-presentation.repository.ts`, `mongodb-notice.repository.ts`, `mongodb-import-job.repository.ts`, `mongodb-rate-limit.repository.ts`.
- `apps/web/src/server/infrastructure/storage/local-disk-storage.gateway.ts` — Implementação fake em disco de `StorageProvider` para dev offline e E2E.
- `apps/web/src/infrastructure/db/http-song.repository.ts`, `http-presentation.repository.ts`, `http-notice.repository.ts` — Consumo dos Route Handlers com cache/fallback em IndexedDB.
- `apps/web/src/infrastructure/storage/drive-download.ts` e `indexeddb-file.store.ts` — Download completo com progresso, retomada `Range` e validação de tamanho.
- `apps/web/src/infrastructure/audio/opus-wasm.encoder.ts` (e `opus-wasm.decoder.ts` apenas se Etapa 0 exigir).
- `apps/web/src/presentation/components/molecules/PinModal.tsx` — Modal de entrada do PIN.
- `crates/opus-wasm/` — Encoder Opus (`libopus` → WASM) em Rust.

### Arquivos alterados
- `apps/web/package.json` — Manter `iron-session` e `mongodb`; remover `@aws-sdk/client-s3` e `@aws-sdk/s3-request-presigner`.
- `apps/web/src/infrastructure/config/env.ts` e `apps/web/.env.example` — `MONGODB_URI`, `REGENTE_PIN`, `SESSION_SECRET`, `GOOGLE_DRIVE_*`, `NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY` (restrita por referrer).
- `apps/web/src/domain/entities/choir.ts` e `song-file.ts` — `deleteAt`, `assets` (original + Opus), ID/versão/tamanho no Drive, `Notice`, `ImportJob`.
- `apps/web/src/di/container.ts` e `server/di/storage.container.ts` — Repositórios HTTP+IndexedDB, `StorageProvider` (Google Drive / Fake Disk).
- `apps/web/src/application/hooks/use-user-role.ts`, `TopNav.tsx`, `ScreenHeader.tsx` — Troca de modo via `PinModal` e validação de sessão no servidor.
- `apps/web/src/application/use-cases/manage/import-folder.usecase.ts` e `ManageScreen.tsx` — Importação copiando original para `"Kit de Ensaio"` + conversão Opus posterior.
- `apps/web/src/presentation/components/molecules/SongViewerModal.tsx` — Barra de progresso, reprodução local e aviso offline.
- `apps/web/src/i18n/types.ts`, `pt-BR.ts`, `en-US.ts`, `es-ES.ts` — Chaves de PIN, rate limit, download, progresso e conversão Opus.

---

## Etapas de Implementação (Ordem Reordenada)

### Etapa 0 — Provas Técnicas (antes de codar features)
- [ ] Testar no Drive com 1 áudio: CORS e download direto com progresso em `files/{id}?alt=media` no navegador (desktop, Android e iPhone real).
- [ ] Provar compilação do encoder Opus (`libopus`) em Rust para WebAssembly (`crates/opus-wasm/`) via Docker.
- [ ] Validar suporte nativo a Opus nos aparelhos do coral (decidir se `opus-wasm.decoder.ts` é necessário).

### Etapa 1 — Autenticação do Regente (`iron-session` + PIN)
- [ ] Criar `apps/web/src/lib/auth/regente.ts` (`iron-session`, cookie `httpOnly`, `Secure`, `SameSite=Lax`, 7 dias, `crypto.timingSafeEqual`, `requireConductorSession()`).
- [ ] Criar rotas `POST/GET /api/auth/pin` e `POST /api/auth/logout` (rate limit por IP no MongoDB com TTL, ou em memória até Etapa 2 conectar o índice TTL).
- [ ] Criar `PinModal.tsx` e atualizar `use-user-role.ts`, `TopNav.tsx` e `ScreenHeader.tsx`.
- [ ] Atualizar chaves i18n e testes unitários de `regente.ts` e `/api/auth/pin`.

### Etapa 2 — MongoDB (Docker em Dev / Atlas em Prod) + `StorageProvider` Fake + Lixeira Cron
- [ ] Configurar `docker-compose.yml` com MongoDB local para desenvolvimento e E2E.
- [ ] Criar `mongodb.client.ts`, índices (`choirId`, `rateLimits` TTL) e repositórios (`songs`, `presentations`, `notices`, `importJobs`, `rateLimits`).
- [ ] Criar interface `StorageProvider` e implementação fake em disco para dev/E2E.
- [ ] Criar rotas `songs`, `presentations`, `notices` (com `requireConductorSession()` nas mutações) e limpeza da Lixeira acionada pelo navegador/Service Worker do regente quando online (`deleteAt <= agora` → Drive → MongoDB).
- [ ] Implementar `http-*.repository.ts` com cache em IndexedDB e conectar no `di/container.ts`.

### Etapa 3 — Importação do Google Drive (copiando o ORIGINAL)
- [ ] Criar rota `POST /api/import/google-drive` protegida por `requireConductorSession()`.
- [ ] Navegar pastas de origem (`drive.readonly`), criar pasta `"Kit de Ensaio"` (`drive.file`), copiar o arquivo ORIGINAL para a pasta do app (mantendo original intacto) e gravar `importJobs` + `songs.assets`.
- [ ] Atualizar `import-folder.usecase.ts` e `ManageScreen.tsx`.

### Etapa 4 — Conversão Opus em Rust WebAssembly
- [ ] Implementar encoder `libopus` → WASM em `crates/opus-wasm/` (64 kbps mono para naipes; 96 kbps estéreo para Playback e Completa).
- [ ] Decodificar MP3/M4A/WAV no navegador com `AudioContext.decodeAudioData` e codificar em Opus via `opus-wasm.encoder.ts`.
- [ ] Salvar versão Opus ao lado da versão original em `songs.assets`.
- [ ] Validar qualidade de ouvido com arquivos reais do coral + testes unitários.

### Etapa 5 — Download Completo com Progresso e Modo Offline
- [ ] Implementar `indexeddb-file.store.ts` (estados `not_downloaded`, `downloading`, `interrupted`, `downloaded`, `outdated`) e `drive-download.ts` (download único completo com progresso e retomada `Range`).
- [ ] Atualizar `SongViewerModal.tsx` para baixar com progresso, validar tamanho, tocar do arquivo local e exibir aviso offline.
- [ ] Aplicar o mesmo fluxo aos PDFs (limite 10 MB; remover limite de 300 MB e mostrar uso).
- [ ] Cobrir os 6 cenários revisados com testes unitários e E2E.

### Etapa 6 — Limpeza e Validação Final
- [ ] Remover `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` e fluxo Dropbox.
- [ ] Atualizar `apps/web/.env.example` apenas com os nomes das variáveis.
- [ ] Executar `pnpm --filter web test`, `pnpm --filter web build` e `pnpm --filter web test:e2e` (>= 80% dos casos de uso).
- [ ] Atualizar `README.md`, `AGENTS.md`, `docs/PRD-v3-etapa-1.md` (se aplicável) e rodar `graphify update .`.
