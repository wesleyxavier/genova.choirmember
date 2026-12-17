## 0. Branch

- [ ] 0.1 Criar worktree em `worktrees/feature/migracao-mongodb-drive-pin` na branch `feature/migracao-mongodb-drive-pin` com base em `develop` (skill `openspec-worktree`).

## 1. Etapa 0 — Prova Técnica (CORS, Range, Opus e libopus WASM)

- [ ] 1.1 Validar download direto no Drive (`files/{id}?alt=media`) com API key restrita por referrer: CORS, `Range` e reprodução Opus em desktop, Android e iPhone real (`OFF-01`..`OFF-10` em `e2e-cases.md`).
- [ ] 1.2 Provar compilação de `libopus` para WebAssembly em Rust (`crates/opus-wasm/`) via Docker.
- [ ] 1.3 Registrar resultado da Etapa 0 (decisão sobre `opus-wasm.decoder.ts` fallback e bitrates iniciais).

## 2. Etapa 1 — PIN do Regente (`iron-session` + `rateLimits`)

- [ ] 2.1 Criar `apps/web/src/lib/auth/regente.ts` (`iron-session`, `SESSION_SECRET`, cookie `httpOnly` 7 dias, `crypto.timingSafeEqual` contra `REGENTE_PIN` sem limite de tamanho, `requireConductorSession()`).
- [ ] 2.2 Criar `POST /api/auth/pin`, `GET /api/auth/pin` e `POST /api/auth/logout` com rate limit por IP (5 erros = 1 min em `rateLimits` TTL).
- [ ] 2.3 Criar `PinModal` (`R16`), menu do avatar (`R17`) e integrar `use-user-role.ts`, `TopNav.tsx`, `ScreenHeader.tsx` com `useI18n()`.
- [ ] 2.4 Testes unitários de `regente.ts` e `/api/auth/pin` (`401`, `429`, `200`).
- [ ] 2.5 Commit e push intermediário (solicitar autorização explícita).

## 3. Etapa 2 — MongoDB + Repositórios + Cache Offline + `StorageProvider` Fake

- [ ] 3.1 Remover `@aws-sdk/client-s3` e `@aws-sdk/s3-request-presigner` de `apps/web/package.json`.
- [ ] 3.2 Criar `mongodb.client.ts` (`MongoClient` global em `MONGODB_URI`, índices `choirId`, `rateLimits.expiresAt` TTL).
- [ ] 3.3 Atualizar entidades (`choir.ts`, `song-file.ts` com `voices`, `voiceId`, `original`/`opus`, `deleteAt`) e repositórios MongoDB (`choirs`, `songs`, `presentations`, `notices`, `importJobs`, `driveConnections`, `rateLimits`).
- [ ] 3.4 Criar Route Handlers `/api/choir`, `/api/songs`, `/api/songs/[id]`, `/api/presentations`, `/api/notices` protegidos por `requireConductorSession()` nas mutações.
- [ ] 3.5 Criar `http-*.repository.ts` com cache offline em IndexedDB e `LocalDiskStorageGateway` para testes E2E/dev.
- [ ] 3.6 Testes unitários de repositórios e rotas (mockando MongoDB).
- [ ] 3.7 Commit e push intermediário (solicitar autorização explícita).

## 4. Etapa 3 — Telas de Cadastro e Nova Identidade Visual (`R1–R17`, `C1–C5`)

- [ ] 4.1 Extrair tokens da proposta visual HTML (`docs/design/proposta-visual-etapa-1.html`) para `globals.css` / `docs/design-system.md` (substituindo "Alvorada Arcade").
- [ ] 4.2 Implementar menu superior 64 px, menu do avatar (`R17`) e estados padrão de lista (carregando, vazio, sem resultado, erro, offline faixa amarela).
- [ ] 4.3 Implementar telas do Regente: `R1` Início, `R2–R4b` Apresentações, `R5–R7` Biblioteca/Detalhe/Nova Música, `R13` Recados, `R14` Configurações (naipes cadastráveis, nomes, Drive/Dropbox).
- [ ] 4.4 Implementar telas do Coralista: `C1` Primeiro acesso (`/bem-vindo`), `C2` Início, `C3` Repertório, `C4` Detalhe apresentação, `C5` Recados.
- [ ] 4.5 Commit e push intermediário (solicitar autorização explícita).

## 5. Etapa 4 — Importação pelo Google Drive (`R8–R12`)

- [ ] 5.1 Implementar `GET /api/drive/connect` e `GET /api/drive/callback` (OAuth sem Playground, `drive.readonly` + `drive.file`, salvando `driveConnections.refreshTokenEnc` com `TOKEN_ENC_KEY`).
- [ ] 5.2 Implementar `POST /api/import/google-drive` criando `importJobs`, pasta `"Kit de Ensaio"`, copiando originais intactos e gravando `songs.assets` (`conversion: 'pendente'`).
- [ ] 5.3 Implementar telas `R8` Origem, `R9` Navegar Drive, `R10` Revisão (com `aliases` de `choirs.voices`), `R11` Progresso e `R12` Histórico.
- [ ] 5.4 Testes unitários do fluxo de importação e reconhecimento.
- [ ] 5.5 Commit e push intermediário (solicitar autorização explícita).

## 6. Etapa 5 — Conversão para Opus (Rust/WASM em Web Worker)

- [ ] 6.1 Finalizar encoder `libopus` → WASM em `crates/opus-wasm/` (64 kbps mono naipes; 96 kbps estéreo Playback/Completa).
- [ ] 6.2 Implementar Web Worker dedicado + `opus-wasm.encoder.ts` usando `AudioContext.decodeAudioData`, progresso e cancelamento.
- [ ] 6.3 Subir Opus para `"Kit de Ensaio"` e atualizar `songs.assets[].opus` e `conversion: 'pronto'`.
- [ ] 6.4 Testes unitários do wrapper e validação do fluxo assíncrono.
- [ ] 6.5 Commit e push intermediário (solicitar autorização explícita).

## 7. Etapa 6 — Lixeira (`R15`) e Limpeza Final

- [ ] 7.1 Implementar `POST /api/trash/purge` (protegido por `requireConductorSession()`) apagando primeiro no Drive e depois no MongoDB.
- [ ] 7.2 Implementar tela `R15` Lixeira com limpeza oportunista ao abrir e botão manual "Esvaziar agora".
- [ ] 7.3 Remover fluxo ativo do Dropbox na UI de importação (mantendo `DropboxApiGateway` atrás de `IStorageGateway` como opção em Configurações) e atualizar `apps/web/.env.example`.
- [ ] 7.4 Executar `npm --prefix apps/web test`, `npm --prefix apps/web run build` e testes E2E (`test:e2e`, cobrindo P0/P1 de `e2e-cases.md` e >= 80% dos casos de uso).

## 8. Pré-PR e Finalização

- [ ] 8.1 Atualizar `README.md`, `AGENTS.md`, `docs/design-system.md` e registrar decisões no `MemoryGraph`.
- [ ] 8.2 Executar `git fetch` e `git merge origin/develop` na branch da feature e re-executar os testes.
- [ ] 8.3 Commit final, push e criação de PR para `develop` (somente após autorização explícita do usuário).
