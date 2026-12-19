# API Contract (legado Next.js)

> Fonte: leitura de `apps/web/src/app/api/**`, `apps/web/src/server/**` e `apps/web/src/client/**`. Somente leitura. Nada foi executado.
> Este arquivo descreve o estado ATUAL. Não decide nada. Itens não lidos aparecem como "não verifiquei".

## 0. Contagem

- `route.ts` encontrados: **23** (não 26, como dizem `design.md` e `tasks.md` 1.1).
- Ativos: **13** arquivos, **18** handlers (`GET`, `POST`, `PATCH`, `DELETE`).
- Desativados: **10** arquivos. Todos exportam `GET`, `POST`, `PUT`, `PATCH` e `DELETE` e respondem `404 {"error":"Not found"}` sem chamada externa (`disabledRoute`, coberto por `src/app/api/import/google-drive/route.spec.ts`).
- Não verifiquei de onde vem o número 26.

## 1. Convenções comuns

- Erros: JSON `{"error": "<mensagem>"}`.
- `handleApiError` (`server/presentation/http/api-error.ts`): `InvalidSongFileError` 400, `RepositoryValidationError` 400, `SongNotFoundError` 404, `StoredFileNotFoundError` 404, `RepositoryNotFoundError` 404, `RepositoryConflictError` 409. Qualquer outro erro: 500 com `error.message` (vaza a mensagem).
- `401 {"error":"Unauthorized"}`: sem sessão. `403 {"error":"Forbidden"}`: sessão sem papel e modo `conductor`.
- Papel exigido, por helper: `requireSession` = qualquer sessão autenticada. `requireConductorSession` = `role=conductor` E `mode=conductor`.
- `choirId` padrão: `"default"` (`DEFAULT_CHOIR_ID`), usado quando a query ou o body não traz o valor.
- Cookie atual: `choirmember_regente_session` (`iron-session`, 7 dias, `httpOnly`, `sameSite=lax`, `secure` em produção, `path=/`). Chave: `SESSION_SECRET` (mínimo 32 caracteres; em `development` há segredo padrão embutido).
- Sessão guarda: `isConductor`, `role`, `mode`, `email`, `authenticatedAt`. Papel vem de `role`; sem `role`, `isConductor===true` vira `conductor`. `chorister` sempre fica com `mode=chorister`.
- `src/middleware.ts` protege páginas (não `/api`). Sem sessão: redireciona para `/entrar?next=...`. Conductor-only: `/biblioteca`, `/importar`, `/configuracoes`, `/lixeira`, `/gerenciar`, `/apresentacoes` (modo diferente de `conductor` volta a `/`).
- **Idempotência:** o código atual não tem `Idempotency-Key` em nenhum lugar (busca por "idempotency" sem resultado). O único mecanismo parecido é `fileId` no upload (secção 2, `POST /api/songs/:id/files`) e `id` opcional no body de `songs`, `presentations` e `notices`.
- Rate limit: só em `POST /api/auth/login`. Chave: `fly:<Fly-Client-IP>` ou a constante `regente-pin`. 5 falhas bloqueiam 60 s. Não usa `X-Forwarded-For`.

## 2. Rotas ativas (13 arquivos, 18 handlers)

| # | Método e caminho | Papel | Entrada | Resposta de sucesso | Erros | Idempotência |
|---|---|---|---|---|---|---|
| 1 | `POST /api/auth/login` | anônimo | JSON `{email, pin}` | `200 {authenticated:true, role:"conductor", mode:"conductor"}` + cookie | `400 Invalid JSON payload`; `400 Email and PIN are required`; `401 {error:"Invalid email or PIN", remainingAttempts}`; `429 {error:"Too many failed attempts", retryAfterSeconds, remainingAttempts?:0}` + `Retry-After`; `500 Session secret is not configured`; `500 Conductor credentials are not configured` | Não se aplica |
| 2 | `POST /api/auth/logout` | anônimo (não valida) | sem body | `200 {authenticated:false}`; destrói a sessão e zera o cookie (`maxAge=0`) | nenhum previsto | Não |
| 3 | `GET /api/auth/session` | anônimo | nenhuma | `200 {authenticated, role, mode}` (`role` e `mode` são `null` se não autenticado) | nenhum | Não |
| 4 | `POST /api/auth/mode` | conductor (role) | JSON `{mode:"conductor"\|"chorister"}` | `200 {authenticated:true, role, mode}` + cookie regravado | `401`; `403` (role diferente de `conductor`); `400 Invalid JSON payload`; `400 Mode must be 'conductor' or 'chorister'`; `500 Session secret is not configured` | Não |
| 5 | `GET /api/choir` | qualquer sessão | query `choirId` (opcional) | `200 {choir}` (cria o padrão se não existir) | `401`; 500 | Não |
| 6 | `POST /api/choir` | conductor | JSON `{choirId?, name?, church?, regenteName?, conductorNote?, voices?}` | `200 {choir}` (upsert parcial) | `401`; `403`; `400 Invalid JSON payload`; `409` ao remover voz que tem arquivos ("Cannot delete a voice that has linked files in songs. Deactivate it instead (active: false)."); 500 | Natural (upsert por `id`) |
| 7 | `GET /api/files/:key` | qualquer sessão; corista só vê arquivo ativo de música legível | path `key`; cabeçalho `Range` opcional | `200` corpo completo; `206` com `Content-Range`; `416` com `Content-Range: bytes */<size>`. Cabeçalhos: `Content-Type`, `Content-Disposition: inline; filename*=UTF-8''...`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, `Accept-Ranges: bytes`, `Content-Length` | `401 Unauthorized` (sem sessão, ou corista sem acesso, ou chave inexistente para corista); `404 File not found` (conductor, chave inválida ou inexistente); 500 | Não |
| 8 | `GET /api/notices` | qualquer sessão | query `choirId` | `200 {notices}` (ordem `createdAt` desc). Corista vê só `active:true` | `401`; 500 | Não |
| 9 | `POST /api/notices` | conductor | JSON `{id?, choirId?, text?, active?}` | `201 {notice}` se cria; `200 {notice}` se `id` existe (atualiza `text` e `active`) | `401`; `403`; `400 Invalid JSON payload`; `400 Notice text is required`; `400 Notice text must be at most 200 characters` | Parcial: `id` existente atualiza; `id` novo é ignorado na criação (o servidor gera UUID) |
| 10 | `GET /api/presentations` | qualquer sessão | query `choirId`, `audience=chorister` (opcional) | `200 {presentations}` (ordem `order` asc). Para corista: só `published!==false`, `status!=="preparacao"`, dentro do período ativo, com `songs[]` filtrado por músicas legíveis | `401`; 500 | Não |
| 11 | `POST /api/presentations` | conductor | JSON `{id?, choirId?, name, status?, order?, driveUrl?, published?, songs?, date?, dates?, time?, activeFrom?, activeUntil?}` | `201 {presentation}` se cria; `200 {presentation}` se `id` existe | `401`; `403`; `400 Invalid JSON payload`; `400 Presentation name is required`; `400 Dates must be YYYY-MM-DD and time must be HH:mm`; `400 Presentation requires at least one valid YYYY-MM-DD date`; `400 activeUntil cannot be earlier than activeFrom` | Parcial (igual a notices). Na criação o `id` do body é aceito |
| 12 | `GET /api/songs` | qualquer sessão | query `choirId`, `audience=chorister`, `onlyActive=true`, `trashOnly=true`, `includeTrash=true` | `200 {songs}`. Corista (ou `audience=chorister`): só músicas legíveis, `files` filtrado para `active:true`. Conductor: ordem `createdAt` desc | `401`; 500 | Não |
| 13 | `POST /api/songs` | conductor | JSON `{id?, choirId?, presentationId?, title, note?, published?, status?, activeFrom?, activeUntil?, files?}` | `201 {song}` se cria; `200 {song}` se `id` existe (não altera `files`) | `401`; `403`; `400 Invalid JSON payload`; `400 Song title is required`; `400 Active period dates must follow YYYY-MM-DD`; `400 activeUntil cannot be earlier than activeFrom`; `409 A song with title "<t>" already exists in the library.` | Parcial. Título duplicado vira `409`, não repete a resposta |
| 14 | `DELETE /api/songs/:id` | conductor | path `id` | `200 {song}` com `deleteAt = agora + 30 dias` (soft delete) | `401`; `403`; `404 Song not found` | Naturalmente repetível |
| 15 | `PATCH /api/songs/:id` | conductor | JSON `{action:"restore"}` | `200 {song}` (remove `deleteAt`) | `401`; `403`; `400 Invalid JSON payload`; `400 Unsupported action`; `404 Song not found` | Repetível |
| 16 | `POST /api/songs/:id/files` | conductor | `multipart/form-data`: `file` (obrigatório), `type` (`pdf`\|`audio`), `label`, `voiceId?`, `fileId?`, `replace?` (`slot`\|`same-name`), `durationSec?` | `201 {song}` (música inteira atualizada) | `401`; `403`; `400 Invalid multipart payload`; `400 File is required`; `400 File type must be 'pdf' or 'audio'`; `400 Replace mode must be 'slot' or 'same-name'`; `400 File label is required`; `400 File name is required`; `400 File is empty`; `400 File exceeds the 10 MB limit`; `404 Song not found: <id>` | **`fileId`** do cliente: repetir o mesmo `fileId` devolve `201` com a música atual e descarta a cópia nova (retry seguro) |
| 17 | `GET /api/storage/usage` | conductor | nenhuma | `200 {totalBytes}` (soma `fs.files.length`) | `401`; `403`; 500 | Não |
| 18 | `POST /api/trash/purge` | conductor | JSON opcional `{ids?: string[], purgeExpired?: boolean, choirId?}`; corpo vazio é aceito | `200 {purgedCount, purgedIds}`. Só apaga músicas que já têm `deleteAt`. Remove todos os arquivos do GridFS da música e depois o documento | `401`; `403`; `400 Invalid JSON payload`; 500 | Repetível (id já apagado é ignorado) |

Regras do upload (`attach-song-file.usecase.ts`):
- `MAX_PDF_BYTES` e `MAX_AUDIO_BYTES`: ambos 10 MiB. Acima disso: `400 File exceeds the 10 MB limit` (o código atual responde `400`, não `413`).
- PDF: `mimeType` salvo sempre `application/pdf`; `label` vira `"PDF"` (ou `"Other"` se enviado).
- Áudio: `mimeType` só aceita `audio/*` ou `video/*`; senão vira `audio/mpeg`.
- `durationSec` só vale se finito, maior que 0 e menor que 86400; é arredondado.
- `replace=slot` (padrão): desativa arquivos de mesmo `type` e `label`. `same-name`: desativa também só se o `fileName` for igual.
- `version` do novo arquivo = maior versão desativada + 1 (padrão 1).
- A gravação do arquivo no GridFS vem antes de vincular à música. Se o vínculo falha ou a música não existe, o arquivo é apagado do GridFS.
- Não há sanitização de `fileName` nem validação de magic bytes (só `type` declarado). Não verifiquei outros pontos.

## 3. Rotas desativadas (10 arquivos)

Todas respondem `404 {"error":"Not found"}` para `GET`, `POST`, `PUT`, `PATCH` e `DELETE`. Sem chamada externa.

| # | Caminho | Estado |
|---|---|---|
| 19 | `/api/drive/callback` | desativada |
| 20 | `/api/drive/connect` | desativada |
| 21 | `/api/drive/connection` | desativada |
| 22 | `/api/import/google-drive` | desativada |
| 23 | `/api/storage/download` | desativada |
| 24 | `/api/storage/dropbox/upload` | desativada |
| 25 | `/api/storage/folder` | desativada |
| 26 | `/api/storage/google-drive/upload` | desativada |
| 27 | `/api/storage/list` | desativada |
| 28 | `/api/storage/providers` | desativada |

(A numeração segue a ordem desta tabela; o total de arquivos é 23.)

## 4. Coleções MongoDB

Fonte: `mongodb.client.ts` e os `mongodb-*.repository.ts`. O banco vem de `MONGODB_URI`; `MONGODB_DB_NAME` é opcional (sem ele, usa o banco da URI).

Coleções declaradas (`MONGO_COLLECTIONS`): `choirs`, `songs`, `presentations`, `notices`, `importJobs`, `driveConnections`, `rateLimits`. Mais as coleções do GridFS: `fs.files` e `fs.chunks`.

Formato de `_id`: em `choirs`, `songs`, `presentations`, `notices`, `importJobs` e `driveConnections`, o `_id` é o `ObjectId` automático do MongoDB. O app **nunca** lê nem expõe esse `_id` (remove em `toX`). A identidade de negócio é o campo `id` (string). Exceção: `rateLimits`, onde `_id` é string (a chave do cliente).

Índices criados em `ensureMongoIndexes` (uma vez por processo):
- `{choirId: 1}` em **todas** as 7 coleções.
- `songs`: `{choirId:1, titleNorm:1}` (não único), `{choirId:1, status:1}`, `{deleteAt:1}`. Sem TTL em `deleteAt` (comentário no código: purga manual).
- `rateLimits`: `{expiresAt:1}` com `expireAfterSeconds: 0` (TTL).
- **Não há** índice em `id` nem índices únicos. Unicidade de título é checada em código (`findOne` antes de gravar), sujeita a corrida.

### 4.1 `choirs` (`MongoChoirRepository`)
- Chave de negócio: `id` (string, padrão `"default"`). Também grava `choirId` = `id`. `findById` consulta `{$or:[{id},{choirId:id}]}`; `save` faz upsert por `{id}`.
- Campos: `id: string`, `choirId: string`, `slug: string`, `name: string`, `church: string`, `conductorNote: string|null`, `regenteName?: string`, `voices?: ChoirVoice[]`.
- `ChoirVoice`: `id, name, abbr: string`, `aliases: string[]`, `order: number`, `active: boolean`.
- Padrão criado: `slug=id`, `name="Coral"`, `church=""`, `regenteName=""`, `conductorNote=null`, 4 vozes (`soprano` S, `contralto` C, `tenor` T, `baixo` B; `order` 1 a 4; `active:true`).
- Regra: remover uma voz que aparece em `songs.files.voiceId` ou `songs.assets.voiceId` gera `409`. (`assets` não existe no tipo `Song`; não verifiquei se há documentos antigos com `assets`.)
- `slug` não é filtrado por nenhuma rota (`findBySlug` existe, sem uso nas rotas).

### 4.2 `songs` (`MongoSongRepository`)
- Chave de negócio: `id` (string, `randomUUID()` ou `id` do cliente).
- Campos: `id`, `choirId`, `presentationId: string` (vazio `""` = música avulsa), `title: string`, `titleNorm: string` (NFD, sem diacríticos, minúsculas, espaços colapsados), `note: string|null`, `published: boolean`, `status: "rascunho"|"disponivel"|"ativa"|"arquivada"` (padrão `ativa`), `activeFrom: string|null`, `activeUntil: string|null` (`YYYY-MM-DD`), `deleteAt: string|null` (ISO 8601), `createdAt`, `updatedAt` (ISO 8601 string), `files: SongFile[]`.
- Datas são **strings ISO**, não `Date` BSON.
- `SongFile`: `id`, `songId`, `type: "pdf"|"audio"`, `label: "PDF"|"Full"|"Instrumental"|"Soprano"|"Alto"|"Tenor"|"Bass"|"Other"`, `voiceId?`, `fileName`, `storageKey` (hex de 24 do GridFS), `mimeType`, `sizeBytes: number`, `durationSec?: number`, `active: boolean`, `uploadedAt: string`, `version?: number`, e campos legados opcionais: `original?`/`opus?` (`{storageKey,fileName,mimeType,sizeBytes}`), `conversion?` (`{status,error?,updatedAt?}`), `source?` (`{provider:"google-drive"|"dropbox"|"local"|"upload", externalId?, path?}`).
- `deleteAt` ausente é tratado como `null`. `restore` faz `$unset deleteAt`. Filtros usam `{deleteAt:null}` OU `{deleteAt:{$exists:false}}`.
- Consultas: `files: {$elemMatch:{storageKey, active:true}}` (acesso de corista a arquivo); `findOneAndUpdate` com **pipeline de agregação** (`$set` com `$map`, `$concatArrays`, `$mergeObjects`) em `attachFile`, com filtro `"files.id": {$ne: file.id}` (idempotência por `fileId`).
- Lixeira: 30 dias (`TRASH_RETENTION_DAYS`). `listExpiredTrash` usa `deleteAt <= agora` comparando strings ISO.
- Duplicata: `409` se existir outra música (id diferente, não excluída) com o mesmo `choirId` e `titleNorm`.

### 4.3 `presentations` (`MongoPresentationRepository`)
- Chave de negócio: `id` (string, `randomUUID()` ou `id` do cliente). Upsert por `{id}`.
- Campos: `id`, `choirId`, `name` (trim; vazio gera erro), `status: "current"|"past"|"preparacao"|"publicada"|"realizada"|"arquivada"`, `order: number`, `driveUrl: string|null`, `published?: boolean`, `songs?: {songId: string, order: number, note?: string|null}[]`, `date?: string|null` (legado; espelha `dates[0]`), `dates?: string[]` (`YYYY-MM-DD`, ordenado, sem duplicata), `time?: string|null` (`HH:mm`), `activeFrom?`, `activeUntil?` (`string|null`).
- Na leitura: se `dates` falta, usa `[date]`; se `date` falta, usa `dates[0]`.
- Regra de visibilidade de corista: `isPresentationActive` (publicada, status diferente de `preparacao` e `arquivada`, dentro do período, fuso `America/Sao_Paulo`).

### 4.4 `notices` (`MongoNoticeRepository`)
- Chave de negócio: `id` (UUID gerado no servidor).
- Campos: `id`, `choirId`, `text` (trim, 1 a 200 caracteres), `active: boolean`, `createdAt`, `updatedAt` (ISO string).
- Método `delete(id)` existe no repositório, mas **nenhuma rota o chama**.

### 4.5 `importJobs` (`MongoImportJobRepository`)
- Chave: `id` (UUID). Campos: `id`, `choirId`, `source: "google-drive"|"dropbox"|"local"`, `folderId?`, `folderName?`, `status: "pending"|"running"|"completed"|"failed"`, `totalFiles`, `processedFiles`, `createdSongs: number`, `errors: string[]`, `createdAt`, `updatedAt`.
- **Nenhuma rota usa este repositório** (só o spec dele). Ver secção 6.
- O tipo `ImportJob` do servidor difere do `ImportJobRecord` do cliente (secção 7).

### 4.6 `driveConnections` (`MongoDriveConnectionRepository`)
- Campos: `id`, `choirId`, `provider: "google-drive"|"dropbox"`, `accountEmail?`, `rootFolderId?`, `refreshTokenEnc: string`, `expiresAt?: string|null`, `createdAt`, `updatedAt`.
- `refreshTokenEnc` = `iv:authTag:cipher` em hex (AES-256-GCM, chave de `TOKEN_ENC_KEY`: 64 hex ou SHA-256 do texto).
- Upsert por `{choirId, provider}`. Nenhuma rota ativa usa. Não verifiquei se existem documentos reais nesta coleção.

### 4.7 `rateLimits` (`MongoRateLimitStore`)
- `_id: string` (chave do cliente: `fly:<ip>` ou `regente-pin`).
- Campos: `choirId: "global"` (fixo, só para o índice), `attempts: number`, `blockedUntil: number|null` (epoch ms), `updatedAt: number` (epoch ms), `expiresAt: Date` (BSON Date; alvo do TTL).
- `expiresAt` = `blockedUntil` se bloqueado, senão `updatedAt + 60 s`.

### 4.8 Não há coleção de sessão
A sessão atual vive só no cookie selado (`iron-session`). Nenhuma coleção `sessions`. Os campos `device_id`, `client_mode` e `last_activity_at` do design não existem hoje.

## 5. GridFS

Arquivo: `server/infrastructure/storage/gridfs-file.store.ts` (driver Node `mongodb`, `GridFSBucket`).

- **Bucket:** padrão, `new GridFSBucket(db)`. Coleções `fs.files` e `fs.chunks`. Sem `bucketName` nem `chunkSizeBytes` customizado (usa o padrão do driver).
- **Escrita (`put`):** `openUploadStream(fileName, {metadata: {mimeType}})`. O conteúdo vai em memória (`Buffer`) e o stream é encerrado. Em erro, `stream.abort()`. Retorna `{key: stream.id.toString(), size}`.
- **Chave:** `ObjectId` do GridFS em hex minúsculo (24 caracteres). Regex `^[a-f0-9]{24}$`. Chave inválida: `open`/`get` devolvem `null`; `delete` ignora (chaves antigas de Drive, Dropbox ou disco nunca existem aqui).
- **Metadata gravada:** `{mimeType: string}`. O nome do arquivo fica em `fs.files.filename`. Tamanho em `fs.files.length`. Sem checksum nem dono.
- **Leitura (`open`):** `bucket.find({_id}).limit(1)`, devolve `{fileName: info.filename, mimeType: info.metadata.mimeType ou "application/octet-stream", size: info.length, stream(range?)}`. O stream usa `openDownloadStream(id, {start, end: range.end + 1})` (o `end` do GridFS é exclusivo; a interface usa fim inclusivo).
- **`get`:** lê tudo em memória (sem uso nas rotas; `GET /api/files/:key` usa `open`).
- **`delete`:** apaga `fs.chunks` por `files_id` e depois `fs.files` por `_id`.
- **`totalBytes`:** `fs.files.aggregate([{$group:{_id:null,total:{$sum:"$length"}}}])`.
- Não há `contentType` do GridFS (campo antigo) nem índices extras além dos que o driver cria. Não verifiquei os índices que o driver Node cria em `fs.files` e `fs.chunks`.

### 5.1 Suporte a GridFS no crate Rust `mongodb`
Verificado em `docs.rs` (consulta nesta sessão):
- Última versão estável listada: **3.11.0**.
- Existe o módulo `mongodb::gridfs` com `GridFsBucket`, `GridFsUploadStream`, `GridFsDownloadStream` e `FilesCollectionDocument`. Nenhuma feature flag aparece para ele.
- `GridFsBucket` (docs.rs): `open_upload_stream(filename)` (encadeia `id`, `with_options`, `chunk_size_bytes`, `metadata`), `open_download_stream(id: Bson)`, `delete(id: Bson)`, `find(filter)`, `drop()`, `rename(id, new_filename)`.
- **Faixa de bytes:** a página de `GridFsBucket` não mostra opção de `start`/`end` em `open_download_stream`. Ou seja, o equivalente ao `openDownloadStream(id, {start, end})` do Node **não aparece** na documentação consultada. Isto é relevante para `Range` (design D8, tasks 7.1 e 7.2).
- Se `GridFsDownloadStream` implementa `futures::AsyncRead` ou `tokio::AsyncRead`: **não verifiquei**.
- Se o crate expõe `GridFsBucketOptions` com `bucket_name`: **não verifiquei**.
- Se o `streaming` de `Range` pode ser feito lendo `fs.chunks` direto (por `files_id` e `n`): **não verifiquei** (seria alternativa, não há decisão).

## 6. Fluxo de importação e `/api/import/google-drive`

**Estado atual (lido):**
- `GET/POST/PUT/PATCH/DELETE /api/import/google-drive` respondem `404 {"error":"Not found"}` (rota desativada, `disabledRoute`). Nenhum código chama a rota (busca por `/api/import` no cliente sem resultado).
- O import real roda **no navegador**: `RunImportJobUseCase` (`client/application/use-cases/import/run-import-job.usecase.ts`). Etapas por música incluída: (1) resolve ou cria o `presentation` por nome; (2) resolve a música por `resolvedSongId` ou título normalizado, senão cria avulsa (`presentationId: ""`); (3) vincula à apresentação via `presentation.songs[]`; (4) lê o arquivo do staging (IndexedDB), converte áudio (Opus no navegador) e envia por `POST /api/songs/:id/files` com `fileId = "<jobId>-<trackId>"`, `replace` = `same-name` (PDF) ou `slot` (áudio); (5) marca a faixa `done` e apaga do staging.
- Estado do job (`ImportJobRecord`): `localStorage` (`choirmember_import_jobs_v1`, máximo 30). Staging dos arquivos: IndexedDB (`indexeddb-import-staging.ts`).
- Status do job no cliente: `review`, `running`, `completed`, `partial_error`. Retry reaproveita `resolvedSongId` e `fileId` (por isso o upload é idempotente).
- `MongoImportJobRepository` existe no servidor, sem rota e sem uso fora do spec. Status do servidor: `pending`, `running`, `completed`, `failed` (conjunto diferente).
- Dependências do Google Drive no servidor: `google-drive-api.gateway.ts`, `dropbox-api.gateway.ts`, `local-disk-storage.gateway.ts`, `storage.container.ts` e casos de uso `storage/*`. Também `driveConnections` e `TOKEN_ENC_KEY`. O `AGENTS.md` diz que Drive e Dropbox estão desativados.
- Hoje: serve como job? **Não no servidor.** O "job" é só do cliente.

**Opções (sem decisão):**
1. Remover `/api/import/google-drive` e o `ImportJobRepository`; manter o import só no cliente (como hoje).
2. Manter a rota devolvendo `404 {"error":"Not found"}` na API Rust (paridade de contrato), sem repositório.
3. Portar `ImportJobRepository` para a API Rust como job no servidor (`importJobs`), com rotas novas que hoje não existem.
4. Portar o import a partir do Google Drive (exigiria reativar `driveConnections`, OAuth e `TOKEN_ENC_KEY`; conflita com a "Decisão vigente" do `AGENTS.md`).
5. Manter `importJobs` só como coleção legada (somente leitura/migração), sem rotas.

Pendente (tasks 1.3): decisão do usuário. Não decidido aqui.

## 7. Ambiguidades e divergências (lista, sem decisão)

1. **26 rotas vs 23 arquivos.** `design.md` e `tasks.md` dizem 26. O código tem 23 `route.ts` (13 ativos, 10 desativados), 18 handlers ativos.
2. **Login atual só existe para o regente.** Usa `REGENTE_EMAIL` e `REGENTE_PIN`. Não há login de corista, `CORALISTA_*`, `client_mode`, `device_id`, `MAX_SESSIONS_PER_ACCOUNT`, cookie `coral_session` nem coleção de sessões. Rate limit atual é por IP (ou chave fixa), não por `(IP, e-mail)`. O campo do body é `pin` (o design fala em "Senha"). Hoje o papel `chorister` só aparece via `POST /api/auth/mode` (regente trocando de modo).
3. **Sessão atual:** 7 dias, sem expiração por inatividade; o design pede 15 min (web) e 30 dias com renovação (PWA). `POST /api/auth/logout` devolve `200 {authenticated:false}`; as tasks 4.5 falam em `204`. `GET /api/auth/session` devolve sempre `200` (nunca `401`); as tasks 4.5 falam em `401` após 16 min.
4. **Cliente chama métodos que a API não exporta** (`client/infrastructure/db/http-*.repository.ts`):
   - `PUT /api/choir`, `PATCH /api/choir`: a rota exporta só `GET` e `POST`.
   - `PUT /api/songs`, `PUT /api/presentations`, `PUT /api/notices`: as rotas exportam só `GET` e `POST`.
   - `DELETE /api/songs?id=`, `DELETE /api/presentations?id=`, `DELETE /api/notices?id=`: as rotas raiz não exportam `DELETE` (só `/api/songs/:id` tem).
   - `GET /api/songs?id=`, `GET /api/songs?presentationId=`, `GET /api/presentations?id=`, `GET /api/choir?slug=`: a API ignora `id`, `presentationId` e `slug`.
   - Formato de resposta: os `http-*` esperam array puro (`Song[]`, `Presentation[]`, `Notice[]`) ou o objeto `Choir`; a API devolve `{songs}`, `{presentations}`, `{notices}` e `{choir}`.
   - `HttpSongRepository.listByChoir` envia `onlyPublished`; a API lê `onlyActive`.
   - Esses repositórios são instanciados em `client/di/container.ts`. Quem os usa de fato: `ThemeOrganizerSection.tsx` importa o container; o alcance completo não verifiquei. O fluxo principal usa `presentation/lib/api-client.ts`, que bate com a API (`POST` + `{song}` etc.).
5. **`GET /api/files/:key`: respostas diferentes por papel.** Corista com chave inexistente ou bloqueada: `401`. Conductor com chave inexistente ou inválida: `404`. A task 7.2 diz "401 igual para bloqueado e inexistente" (vale só para corista).
6. **Upload acima de 10 MB:** hoje `400 File exceeds the 10 MB limit` (o arquivo inteiro já foi lido em memória). A task 7.3 espera `413`. O limite vale para PDF e para áudio (`MAX_AUDIO_BYTES` = 10 MiB); o `AGENTS.md` cita 10 MB só para PDF e Opus 96 kbps para áudio.
7. **Nome de arquivo:** hoje não há sanitização de `fileName` nem rejeição de `../`. A task 7.3 pede "rejeitado ou sanitizado".
8. **`POST` de criação com `id` vindo do cliente.** `songs`, `presentations` e `notices` tratam `id` existente como atualização. Hoje isso é a "idempotência" parcial. O design D7 propõe `Idempotency-Key` com `422` e `409`, que não existe. Falta definir como os dois mecanismos convivem. Ambiguidade extra: em `notices`, `id` novo é ignorado na criação; em `songs` e `presentations`, é aceito.
9. **Datas como string ISO** (`createdAt`, `updatedAt`, `deleteAt`) e `rateLimits.expiresAt` como BSON `Date`. As structs Rust precisam manter esses tipos para ler o banco atual.
10. **`_id` automático (`ObjectId`) vs `id` string.** Os repositórios Rust precisam consultar por `id`, não por `_id`. Não há índice único em `id`.
11. **Documentos antigos:** possíveis campos legados `assets[].voiceId` (choir), `files[].original`, `opus`, `conversion`, `source`, `storageKey` de Drive, Dropbox ou disco (não GridFS). Não verifiquei documentos reais do banco.
12. **`choirs` com `id` e `choirId`.** Ambos gravados; `findById` usa `$or`. Falta confirmar qual o Rust deve tratar como chave.
13. **`/api/notices?choirId` e outros leem `choirId` da query.** Qualquer sessão pode consultar outro `choirId` (sem checagem de pertença). Não há multi-coral validado.
14. **`handleApiError` devolve `error.message` em 500.** O design (D5, task 3.5) quer `500` genérico.
15. **`drive/*`, `storage/*` (exceto `usage`), `import/google-drive`:** `tasks.md` 8.1 diz "respondem desativado". O código responde `404 {"error":"Not found"}`.
16. **`ImportJob` (servidor) vs `ImportJobRecord` (cliente):** campos e status diferentes (`pending|running|completed|failed` vs `review|running|completed|partial_error`). Sem rota que os una.
17. **GridFS `Range` no crate Rust:** a documentação consultada não mostra opção de faixa de bytes; AsyncRead e `bucket_name` não verifiquei.
18. **Fly.io:** `getClientIp` depende do cabeçalho `fly-client-ip`. Fora do Fly, todas as tentativas caem na chave única `regente-pin`.
19. **Sessão em `development`:** `getSessionSecret` usa segredo embutido fora de produção; o design (task 2.3) manda falhar se `SESSION_SECRET` for ausente ou curto.
20. **`/api/storage/usage`** ignora `choirId` (soma todo o GridFS). A barra de 300 MB citada no `AGENTS.md` não vem desta rota; não verifiquei onde o limite é aplicado.
