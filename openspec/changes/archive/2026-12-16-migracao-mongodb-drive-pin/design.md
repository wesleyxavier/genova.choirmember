## Context

Esta mudança implementa toda a **Etapa 1 do PRD v3 (Revisão 3)**: migração do protótipo local (IndexedDB/Supabase/Alvorada Arcade) para **MongoDB Atlas** (Docker em dev), **Google Drive** (pasta `"Kit de Ensaio"`, leitura pública por link + API key restrita por referrer) com **Dropbox** mantido atrás de `IStorageGateway` como opção configurável, autenticação do regente por **PIN + `iron-session`**, **naipes cadastráveis** (`choirs.voices`), **conversão Opus em Rust WebAssembly** em Web Worker, **Lixeira oportunista/manual** e todas as telas **`R1–R17` e `C1–C5`** na nova identidade visual verde e creme.

## Goals / Non-Goals

**Goals:**
- Validar na Etapa 0: CORS e `Range` no Google Drive, suporte nativo Opus em desktop/Android/iPhone e compilação `libopus` → WASM em Rust via Docker.
- Isolar auth do regente em `apps/web/src/lib/auth/regente.ts` (`iron-session`, `crypto.timingSafeEqual`, `rateLimits` TTL no MongoDB) e proteger todas as rotas de escrita com `requireConductorSession()`.
- Persistir `choirs`, `songs` (com `assets.original` e `assets.opus`), `presentations`, `notices`, `importJobs`, `driveConnections` e `rateLimits` no MongoDB via `MongoClient` global (`MONGODB_URI`), com cache offline em IndexedDB.
- Manter `StorageProvider` (`IStorageGateway`) com Google Drive OAuth (sem Playground), Dropbox opcional e `LocalDiskStorageGateway` para dev/E2E.
- Entregar todas as telas `R1–R17` e `C1–C5` com Atomic Design, `useI18n()` e nova proposta visual.
- Converter áudios para Opus (64 kbps mono naipes, 96 kbps estéreo Playback/Completa) em Web Worker Rust WASM após importação dos originais.
- Executar limpeza da Lixeira via `POST /api/trash/purge` (oportunista ao abrir `/lixeira` e manual).

**Non-Goals:**
- Tela de Estudo (player + PDF) e download completo offline no aparelho (Etapa de Estudo posterior).
- Cloudflare R2, `@aws-sdk/client-s3` e cron no servidor durante fase de teste.
- Treino de afinação, Desafios, Membros e login Google do regente.

## Decisions

1. **Etapa 0 antes do código de mídia:** Provar `libopus` → WASM e CORS/`Range` no Drive antes de construir importação/conversão.
2. **Auth (`iron-session` + `rateLimits` TTL):** Cookie `httpOnly` 7 dias assinado com `SESSION_SECRET`; PIN comparado via SHA-256 + `crypto.timingSafeEqual` (aceita strings longas como hashes/tokens); contador de IP no MongoDB com TTL de 1 min após 5 erros.
3. **MongoDB Atlas + Fakes para Testes:** `MONGODB_URI` conecta direto no Atlas em dev Docker e produção; testes unitários/E2E usam mocks e `LocalDiskStorageGateway`.
4. **Conversão Opus desacoplada da importação:** Importação copia originais para `"Kit de Ensaio"` com `conversion: 'pendente'`; Web Worker Rust WASM converte e preenche `opus` + `conversion: 'pronto'`.
5. **Lixeira sem TTL:** `songs.deleteAt` (+30 dias) sem TTL; `POST /api/trash/purge` apaga primeiro no Drive (`driveConnections.refreshTokenEnc` com `TOKEN_ENC_KEY`) e depois no MongoDB.

## Risks / Trade-offs

- **Suporte Opus no iOS/Safari:** Se Etapa 0 detectar falha em algum aparelho, `opus-wasm.decoder.ts` entra como fallback; caso contrário, não é adicionado.
- **Tokens do Dropbox expirando:** Mantido como opção secundária em `IStorageGateway` para seleção em `/configuracoes`.
