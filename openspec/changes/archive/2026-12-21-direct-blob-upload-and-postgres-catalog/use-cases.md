# Use Cases

> **Convenções de teste**
> - Backend Unit: `cargo test` com fakes (store, catálogo, relógio). Backend Funcional: HTTP em memória no Axum. Backend Integração: Testcontainers (Postgres, Mongo) e o emulador do Blob. Frontend Unit: Vitest. Frontend E2E: Playwright (desktop e mobile, com screenshots).
> - **Todo use case tem E2E.** Nos use cases Backend only, o E2E chama a API por HTTP real (Playwright `APIRequestContext`) contra `E2E_BASE_URL`. O dono sobe o container de cada caso com as envs certas (`DATABASE_URL`, `MONGODB_URI`, `FILE_STORE`, `CRON_SECRET`). Modos: **local** (docker/compose.app.yml + emulador), **banco real de teste** e **produção**.
> - **Modo produção:** o teste só cria dados próprios marcados com prefixo `e2e-` (título e `storageKey`), apaga o que criou e não depende de dados reais. Nenhuma credencial passa pelo chat nem por `.env` lido por agente.

---

## UC-01: Enviar arquivo direto ao Blob

**Ator:** Regente
**Tipo:** `Frontend + Backend`
**Pré-condição:** regente com sessão `conductor`; música existente fora da lixeira; arquivo com no máximo 4,5 MB.

### Fluxo Principal
1. O regente escolhe o arquivo na música.
2. O app valida tipo e tamanho (e converte o áudio, UC-03).
3. O app chama a autorização de upload com `type`, `label`, nome, MIME e tamanho.
4. A API valida e devolve chave, credencial temporária e expiração.
5. O app envia o arquivo direto ao Blob.
6. O app chama a confirmação com `Idempotency-Key`.
7. A API faz `stat` no objeto, grava o registro (`attach_file`) e devolve a música.
8. O app mostra o arquivo na música.

### Fluxos Alternativos
- **2a.** Arquivo acima de 4,5 MB → o app recusa com mensagem traduzida e não chama a API.
- **4a.** Papel coralista → 403. MIME inválido → 415. Tamanho acima do limite → 413.
- **5a.** Credencial expirada → o app pede nova autorização e repete o envio.
- **6a.** Confirmação repetida com a mesma chave → mesma resposta, sem duplicar.
- **7a.** Objeto inexistente → 404. Tamanho ou MIME divergentes → apaga o objeto e recusa. Música na lixeira → apaga o objeto e 404.

### Cenários de Teste — Backend Unit
- **Given** `FileService` com store e catálogo falsos **When** `authorize_upload` recebe 5 MB **Then** retorna `TooLarge` e não emite credencial.
- **Given** MIME `image/png` para `type=pdf` **When** `authorize_upload` **Then** retorna `UnsupportedMediaType`.
- **Given** objeto com tamanho real de 6 MB no store falso **When** `confirm_upload` **Then** apaga o objeto e retorna `TooLarge`.
- **Given** objeto ausente no store falso **When** `confirm_upload` **Then** retorna `NotFound` sem chamar `attach_file`.
- **Given** `attach_file` devolve `attached=false` **When** `confirm_upload` **Then** apaga a cópia nova e devolve a música existente.

### Cenários de Teste — Backend Funcional
- **Given** sessão do regente **When** `POST /api/songs/{id}/files/authorize` com PDF de 2 MB **Then** 200 com `key`, `uploadToken` e `expiresAt`.
- **Given** sessão do regente **When** a mesma chamada com 5 MB **Then** 413.
- **Given** sessão de coralista **When** a mesma chamada **Then** 403.
- **Given** objeto presente no emulador **When** `POST /api/songs/{id}/files/confirm` com `Idempotency-Key` **Then** 200 com a música e o arquivo em `files[]`.
- **Given** a confirmação já feita **When** repetida com o mesmo `Idempotency-Key` **Then** a mesma resposta e um único arquivo.

### Cenários de Teste — Backend Integração
- **Given** Postgres e o emulador do Blob reais **When** autorizar, enviar e confirmar um PDF **Then** a linha existe em `song_files` com `storage_key` e o objeto existe no emulador.
- **Given** `replace=slot` com arquivo anterior **When** confirmar o novo **Then** o anterior fica inativo na mesma transação.

### Cenários de Teste — Frontend Unit
- **Given** o seletor de arquivo **When** o regente escolhe um PDF de 4,6 MB **Then** o componente mostra o erro traduzido e não dispara a chamada.
- **Given** a credencial expirada **When** o envio recebe 401/403 do bucket **Then** o cliente pede nova autorização uma vez.

### Cenários de Teste — Frontend E2E
- **Given** o regente em `Gerenciar` com o emulador ativo **When** envia um PDF de 3 MB **Then** o arquivo aparece na música após o round-trip e persiste ao recarregar.
- **Given** o mesmo cenário em desktop e mobile **When** envia um PDF de 4,6 MB **Then** a UI mostra a recusa e nada é gravado.
- **Given** `E2E_BASE_URL` apontando para o container do ambiente escolhido (local, banco real de teste ou produção) **When** o fluxo autorizar, enviar e confirmar roda com um PDF `e2e-` **Then** o registro existe e é apagado ao final do teste.

---

## UC-02: Baixar arquivo direto do Blob

**Ator:** Coralista e Regente
**Tipo:** `Frontend + Backend`
**Pré-condição:** sessão válida; arquivo ativo vinculado a uma música.

### Fluxo Principal
1. O app abre a música (PDF ou áudio).
2. O app chama `GET /api/files/{key}/url` com o cookie `coral_session`.
3. A API valida a sessão. Para coralista, confere se a música é legível por coralistas; regente em modo regente lê qualquer arquivo ativo.
4. A API devolve a URL temporária (60 a 300 s) e `expiresAt`.
5. PDF.js ou o player baixa direto do Blob, com `Range` 206.
6. O app mostra a partitura ou toca o áudio.

### Fluxos Alternativos
- **3a.** Música em rascunho, arquivada, na lixeira ou não publicada, para coralista → 401, igual ao de chave inexistente.
- **3b.** Sem sessão → 401. Chave malformada para regente → 404.
- **5a.** A URL expira durante o uso → o app pede outra URL e retoma sem fechar a tela.
- **5b.** O arquivo já está no cache offline do PWA → o app usa o cache e não chama a API.

### Cenários de Teste — Backend Unit
- **Given** música publicada e coralista **When** `issue_download` **Then** retorna a URL do store falso com o prazo.
- **Given** música em rascunho e coralista **When** `issue_download` **Then** retorna `Denied`.
- **Given** chave inexistente e coralista **When** `issue_download` **Then** retorna `Denied`, igual ao caso do rascunho.
- **Given** chave malformada e regente **When** `issue_download` **Then** retorna `NotFound`.

### Cenários de Teste — Backend Funcional
- **Given** sessão de coralista e música publicada **When** `GET /api/files/{key}/url` **Then** 200 com `url` e `expiresAt`.
- **Given** sessão de coralista e música em rascunho **When** a mesma chamada **Then** 401.
- **Given** nenhuma sessão **When** a mesma chamada **Then** 401.
- **Given** regente em modo coralista **When** a mesma chamada num arquivo bloqueado **Then** 401 (regra atual de audiência).

### Cenários de Teste — Backend Integração
- **Given** Postgres real com música publicada e objeto no emulador **When** o coralista pede a URL e baixa com `Range: bytes=0-99` **Then** o emulador responde 206 com 100 bytes e `Content-Range`.
- **Given** URL emitida e prazo vencido **When** o cliente a usa **Then** o emulador recusa.

### Cenários de Teste — Frontend Unit
- **Given** o cliente de arquivos com a URL expirada **When** o player recebe erro de acesso **Then** pede nova URL uma vez e retoma.
- **Given** arquivo no cache offline **When** o app abre a música **Then** não chama o endpoint de URL.

### Cenários de Teste — Frontend E2E
- **Given** coralista numa música publicada **When** abre o PDF e toca o áudio **Then** a partitura renderiza e o áudio toca, com requisições `206` ao emulador.
- **Given** coralista numa música em rascunho **When** tenta abrir o arquivo por link direto **Then** a UI mostra o estado de arquivo indisponível (desktop e mobile).
- **Given** `E2E_BASE_URL` do ambiente escolhido **When** o teste baixa um arquivo `e2e-` com `Range: bytes=0-99` **Then** recebe 206 com 100 bytes.

---

## UC-03: Converter áudio para `.m4a`

**Ator:** Regente
**Tipo:** `Frontend only`
**Pré-condição:** regente escolheu um áudio (MP3, WAV, FLAC, M4A, etc.) numa faixa de música.

### Fluxo Principal
1. O app lê a duração, os canais e o bitrate original do áudio.
2. O app calcula o bitrate-alvo: `min(96 kbps, bitrate original, 4,5 MB × 8 ÷ duração)`, com margem para o contêiner.
3. O app converte para AAC LC em `.m4a`, estéreo, no navegador (encoder em Rust/WASM ou outro, conforme o spike).
4. O app confere que o arquivo gerado tem no máximo 4,5 MB.
5. O app entrega o `.m4a` ao fluxo de upload (UC-01), com MIME `audio/mp4` e `durationSec`.

### Fluxos Alternativos
- **1a.** Áudio mono na origem → o app converte para estéreo (duplica o canal), nunca grava mono.
- **2a.** Bitrate original abaixo de 96 kbps → mantém o original.
- **2b.** Música longa → o bitrate cai até caber em 4,5 MB.
- **2c.** Nem o piso de bitrate (a definir pelo dono) cabe em 4,5 MB → recusa com mensagem que informa a duração máxima.
- **3a.** Navegador sem suporte ao encoder → mensagem de erro traduzida e nenhum envio.
- **3b.** Arquivo corrompido → mensagem de erro e nenhum envio.
- **4a.** Arquivo gerado ainda acima de 4,5 MB → repete com bitrate menor até o piso e então recusa.

### Cenários de Teste — Frontend Unit
- **Given** áudio de 128 kbps e 3 minutos **When** o planejador calcula o alvo **Then** o alvo é 96 kbps.
- **Given** áudio de 64 kbps **When** o planejador calcula o alvo **Then** o alvo é 64 kbps.
- **Given** áudio de 10 minutos **When** o planejador calcula o alvo **Then** o alvo cai abaixo de 96 kbps e o tamanho estimado fica até 4,5 MB.
- **Given** duração em que o piso não cabe **When** o planejador calcula **Then** retorna recusa com a duração máxima.
- **Given** áudio mono **When** a conversão roda **Then** a saída tem 2 canais.
- **Given** a saída com mais de 4,5 MB **When** a conversão confere o tamanho **Then** repete com bitrate menor, um passo por vez, até o piso.

### Cenários de Teste — Frontend E2E
- **Given** o regente em `Gerenciar` **When** envia um MP3 estéreo de 3 minutos **Then** o arquivo na música é `.m4a` com no máximo 96 kbps e toca no player.
- **Given** o regente em `Gerenciar` **When** envia um áudio de 12 minutos **Then** o `.m4a` final tem até 4,5 MB e toca.
- **Given** o regente em `Gerenciar` **When** envia um áudio cujo piso não cabe **Then** a UI mostra a recusa com a duração máxima (desktop e mobile).

> O que depende do spike (qual encoder AAC roda no navegador, inclusive no Safari antigo) fica nas tasks. Estes cenários testam o planejamento, o limite e o resultado, não o encoder específico.

---

## UC-04: Excluir arquivo ou música

**Ator:** Regente (e o cron, no UC-07)
**Tipo:** `Frontend + Backend`
**Pré-condição:** regente com sessão `conductor`; música com arquivos ativos.

### Fluxo Principal
1. O regente aciona `Excluir` (arquivo) ou `Excluir permanentemente` (música na lixeira).
2. O app abre o modal de confirmação do sistema (`openConfirmDialog`).
3. O regente confirma.
4. O app chama a API de exclusão com `Idempotency-Key`.
5. A API remove o registro no catálogo (Postgres).
6. A API apaga o objeto no Blob.
7. O app atualiza a lista e mostra a confirmação.

### Fluxos Alternativos
- **3a.** O regente cancela → nada muda.
- **4a.** Papel coralista → 403. Sem sessão → 401.
- **4b.** A mesma chamada repetida com o mesmo `Idempotency-Key` → mesma resposta, sem erro.
- **6a.** O objeto já não existe no Blob → a exclusão conclui com sucesso (idempotente).
- **6b.** O Blob falha ao apagar → a API devolve erro, o registro permanece para nova tentativa e o app informa a falha.

### Cenários de Teste — Backend Unit
- **Given** store falso com o objeto **When** `delete_file` roda **Then** apaga o objeto e o registro.
- **Given** store falso sem o objeto **When** `delete_file` roda **Then** conclui com sucesso.
- **Given** store falso que falha ao apagar **When** `delete_file` roda **Then** retorna erro e mantém o registro.
- **Given** música com 3 arquivos **When** a exclusão permanente roda **Then** apaga os 3 objetos.

### Cenários de Teste — Backend Funcional
- **Given** sessão do regente **When** `DELETE /api/songs/{id}/files/{fileId}` **Then** 200 e o arquivo some de `files[]`.
- **Given** sessão de coralista **When** a mesma chamada **Then** 403.
- **Given** a mesma chamada repetida com o mesmo `Idempotency-Key` **Then** mesma resposta, sem duplicar efeito.

### Cenários de Teste — Backend Integração
- **Given** Postgres e emulador reais com um arquivo **When** exclui o arquivo **Then** a linha some de `song_files` e o objeto some do emulador.
- **Given** o emulador indisponível **When** exclui o arquivo **Then** a linha permanece e a API devolve erro.

### Cenários de Teste — Frontend Unit
- **Given** o botão `Excluir` **When** o regente clica **Then** o app abre o modal de confirmação e não chama a API antes de confirmar.
- **Given** o modal aberto **When** o regente cancela **Then** nenhuma chamada é feita.

### Cenários de Teste — Frontend E2E
- **Given** uma música com PDF e áudio **When** o regente exclui o áudio e confirma **Then** o áudio some da música e o arquivo some do emulador.
- **Given** uma música na lixeira **When** o regente confirma `Excluir permanentemente` **Then** ela some da Lixeira (desktop e mobile).
- **Given** `E2E_BASE_URL` do ambiente escolhido **When** o teste exclui um arquivo `e2e-` **Then** o registro e o objeto somem.

---

## UC-05: Catálogo no PostgreSQL com migrations

**Ator:** Sistema (API) e Dono/operador
**Tipo:** `Backend only`
**Pré-condição:** `DATABASE_URL` definida (Postgres do `docker/compose.app.yml` em dev e testes; session pooler do Supabase em produção).

### Fluxo Principal
1. O operador roda as migrations do SQLx em `apps/api/migrations/`.
2. A API sobe com `CATALOG_STORE=postgres` e abre o pool de conexões.
3. A API cria, lê, atualiza e move para a lixeira músicas e apresentações pelas portas existentes, agora com adaptadores Postgres.
4. A API grava e lê os registros de arquivo (só `storage_key` e metadados) na mesma transação da música.
5. Sessões, rate limit, idempotência, rascunho e notificações continuam no MongoDB.

### Fluxos Alternativos
- **1a.** Uma migration falha → o processo para, o banco fica na versão anterior e o deploy não segue.
- **1b. (manual, com o dono)** Depois das migrations em produção, o dono e o agente validam juntos a conexão pelo session pooler: a API conecta, as tabelas existem, um insert e um select simples funcionam, o SQLx roda sem erro de prepared statement e o job do `pg_cron` está agendado e grava em `cron_runs`.
- **2a.** `CATALOG_STORE=postgres` sem `DATABASE_URL` → a API não sobe e registra o motivo.
- **2b.** O pooler recusa prepared statements → a API desliga o cache de statements do SQLx (resolvido no spike).
- **3a.** `CATALOG_STORE=memory` ou `mongo` → a API usa o adaptador escolhido e o fluxo segue igual.
- **4a.** Falha na transação → nenhuma linha parcial é gravada.

### Cenários de Teste — Backend Unit
- **Given** `CATALOG_STORE=postgres` sem `DATABASE_URL` **When** a configuração é lida **Then** retorna erro com o motivo.
- **Given** adaptador em memória **When** as regras do catálogo rodam **Then** passam as mesmas regras de acesso e de lixeira dos outros adaptadores (suíte compartilhada de contrato da porta).

### Cenários de Teste — Backend Funcional
- **Given** API com adaptador Postgres **When** `POST /api/songs` e depois `GET /api/songs` **Then** a música criada aparece na lista.
- **Given** API com adaptador Postgres **When** a música vai para a lixeira **Then** deixa de aparecer para coralistas.
- **Given** a API com Postgres **When** o regente entra com e-mail e PIN **Then** a sessão é criada no Mongo e o cookie é emitido.

### Cenários de Teste — Backend Integração
- **Given** Postgres vazio via Testcontainers **When** as migrations rodam **Then** existem as tabelas do catálogo e `cron_runs`.
- **Given** as migrations já aplicadas **When** rodam de novo **Then** nada muda (idempotente).
- **Given** uma música com 2 arquivos **When** a transação falha no segundo arquivo **Then** nenhuma linha da música é gravada.
- **Given** o mesmo conjunto de testes de contrato **When** roda no Postgres e no adaptador em memória **Then** ambos passam.
- **(manual, produção)** **Given** `DATABASE_URL` de produção nas envs da Vercel **When** o dono roda a checagem de saúde e cola o resultado **Then** a conexão, as tabelas e o agendamento do `pg_cron` estão corretos.

### Cenários de Teste — E2E (API real)
- **Given** o container do ambiente escolhido (local, banco real de teste ou produção) **When** o teste cria uma música `e2e-`, lista e a move para a lixeira **Then** cada resposta confere e a música é apagada ao final.
- **Given** o mesmo container **When** o teste consulta a saúde da API **Then** informa o Postgres conectado e as migrations aplicadas.

---

## UC-06: Cron rota A — gravar a última execução

**Ator:** Cron (`pg_cron` + `pg_net`)
**Tipo:** `Backend only`
**Pré-condição:** `CRON_SECRET` configurado na API e no job do `pg_cron`; tabela `cron_runs` criada pelas migrations.

### Fluxo Principal
1. O `pg_cron` dispara no horário agendado.
2. O `pg_net` chama a rota A (`POST /api/cron/heartbeat`) com `Authorization: Bearer <CRON_SECRET>`.
3. A API compara o segredo em tempo constante.
4. A API grava em `cron_runs` a data e hora UTC da execução.
5. A API responde 200 com `lastRunAt`.
6. O `pg_cron` chama a rota B (UC-07).

### Fluxos Alternativos
- **3a.** Segredo ausente ou errado → 401 e nada é gravado.
- **3b.** `CRON_SECRET` não configurado na API → 503.
- **4a.** O Postgres está indisponível → 503 e o `pg_cron` registra a falha; a rota B não roda.
- **4b.** Duas chamadas ao mesmo tempo → ambas gravam, vale a mais recente (sem erro).

### Cenários de Teste — Backend Unit
- **Given** segredo correto **When** o comparador valida **Then** aceita.
- **Given** segredo com tamanho diferente **When** o comparador valida **Then** recusa sem vazar o tempo.
- **Given** relógio falso em `2026-12-19T03:00:00Z` **When** o serviço grava a execução **Then** grava essa data.

### Cenários de Teste — Backend Funcional
- **Given** segredo válido **When** `POST /api/cron/heartbeat` **Then** 200 com `lastRunAt`.
- **Given** segredo errado **When** a mesma chamada **Then** 401 e `cron_runs` não muda.
- **Given** `CRON_SECRET` ausente **When** a mesma chamada **Then** 503.
- **Given** um cookie `coral_session` de regente e nenhum Bearer **When** a mesma chamada **Then** 401 (a sessão não vale para o cron).

### Cenários de Teste — Backend Integração
- **Given** Postgres real com migrations **When** a rota A roda **Then** `cron_runs` tem uma linha com a data atual.
- **Given** a rota A rodada duas vezes **When** consulta `cron_runs` **Then** `lastRunAt` é a data da segunda execução.
- **Given** o Postgres parado **When** a rota A roda **Then** 503.

### Cenários de Teste — E2E (API real)
- **Given** o container do ambiente escolhido com `CRON_SECRET` **When** o teste chama a rota A com o segredo **Then** 200 com `lastRunAt` recente.
- **Given** o mesmo container **When** o teste chama a rota A com segredo errado **Then** 401.

---

## UC-07: Cron rota B — desativar sessões expiradas e lixeira vencida

**Ator:** Cron (`pg_cron` + `pg_net`)
**Tipo:** `Backend only`
**Pré-condição:** rota A concluída; `CRON_SECRET` válido; sessões no MongoDB; catálogo no Postgres; objetos no Blob.

### Fluxo Principal
1. O `pg_net` chama a rota B (`POST /api/cron/cleanup`) com `Authorization: Bearer <CRON_SECRET>`.
2. A API valida o segredo em tempo constante.
3. A API apaga as sessões expiradas no MongoDB.
4. A API lista as músicas na lixeira com `deleteAt` vencido (mais de 30 dias).
5. Para cada música, a API apaga os objetos no Blob e depois o registro e os arquivos no Postgres.
6. A API apaga os objetos autorizados e nunca confirmados há mais de 24 horas.
7. A API responde 200 com as contagens (`sessions`, `songs`, `objects`, `orphans`).

### Fluxos Alternativos
- **1a.** A rota roda duas vezes seguidas → a segunda não altera nada.
- **2a.** Segredo errado → 401 e nada é apagado. `CRON_SECRET` ausente → 503.
- **3a.** O MongoDB está indisponível → a API ainda executa a limpeza do catálogo e responde 207 com o erro das sessões.
- **5a.** O Blob falha ao apagar um objeto → o registro da música permanece e é reprocessado na próxima execução; as outras músicas seguem.
- **5b.** O objeto já não existe → conta como apagado (idempotente).
- **7a.** Nada vencido → 200 com contagens zeradas.

### Cenários de Teste — Backend Unit
- **Given** relógio fixo e 3 sessões, 2 expiradas **When** a limpeza roda **Then** remove 2.
- **Given** músicas com `deleteAt` de 31 dias e de 29 dias **When** a limpeza roda **Then** apaga só a de 31 dias.
- **Given** store falso que falha num objeto **When** a limpeza roda **Then** mantém o registro dessa música e apaga as outras.
- **Given** nenhum item vencido **When** a limpeza roda **Then** devolve contagens zeradas.
- **Given** um upload autorizado há 25 horas sem confirmação **When** a limpeza roda **Then** apaga o objeto e o registro pendente.

### Cenários de Teste — Backend Funcional
- **Given** segredo válido e dados vencidos **When** `POST /api/cron/cleanup` **Then** 200 com as contagens.
- **Given** segredo errado **When** a mesma chamada **Then** 401 e nada é apagado.
- **Given** `CRON_SECRET` ausente **When** a mesma chamada **Then** 503.
- **Given** a rota B chamada duas vezes **When** a segunda chamada roda **Then** 200 com contagens zeradas.
- **Given** o MongoDB indisponível **When** a rota roda **Then** 207 com o erro das sessões e a limpeza do catálogo feita.

### Cenários de Teste — Backend Integração
- **Given** Postgres, MongoDB e emulador reais com 1 música vencida e 1 sessão expirada **When** a rota B roda **Then** a linha e o objeto da música somem, a sessão some e a música de 29 dias permanece.
- **Given** o emulador indisponível **When** a rota B roda **Then** a música vencida permanece no Postgres.
- **Given** a rota A seguida da rota B **When** consulta `cron_runs` **Then** a data da rota A está gravada e a limpeza foi feita.

### Cenários de Teste — E2E (API real)
- **Given** o container do ambiente escolhido e uma música `e2e-` vencida e uma sessão `e2e-` expirada **When** o teste chama a rota B com o segredo **Then** os dois itens somem e os dados reais não mudam.
- **Given** o mesmo container **When** o teste chama a rota B com segredo errado **Then** 401 e nada é apagado.
- **Given** o ambiente é produção **When** o teste roda **Then** valida apenas 401, 503 e a limpeza dos itens `e2e-` próprios.

---

## UC-08: Ambiente local com emulador do Blob

**Ator:** Dev
**Tipo:** `Backend only`
**Pré-condição:** Docker instalado; nenhuma credencial da Vercel ou do Supabase.

### Fluxo Principal
1. O dev sobe `docker compose up -d` com PostgreSQL e MongoDB locais, ambos zerados.
2. O dev roda as migrations do SQLx no Postgres local.
3. O dev sobe o emulador (`apps/blob-emulator/`, Node.js + Express) num host local.
4. O dev sobe a API com `FILE_STORE=local`, `CATALOG_STORE=postgres` e o host do emulador.
5. O dev sobe o front (`pnpm --filter web dev`).
6. O regente envia um arquivo; o emulador grava em disco e a API confirma (UC-01).
7. O coralista baixa o arquivo com `Range` 206 do emulador (UC-02).
8. O dev chama as rotas do cron manualmente (script) com o `CRON_SECRET` local (UC-06 e UC-07).

### Fluxos Alternativos
- **3a.** A pasta de dados do emulador é apagada → o ambiente volta zerado, sem erro.
- **4a.** `FILE_STORE=local` sem o host do emulador → a API não sobe e registra o motivo.
- **6a.** Credencial expirada no emulador → o emulador recusa como o bucket real.
- **8a.** Sem o `pg_cron` local, o script substitui o agendamento.

### Cenários de Teste — Backend Unit (emulador, `node:test` ou Vitest)
- **Given** o emulador com uma credencial emitida **When** o envio chega antes da expiração **Then** grava o objeto no disco.
- **Given** a credencial expirada **When** o envio chega **Then** responde 403.
- **Given** a credencial de um objeto **When** o envio usa outra chave **Then** responde 403.
- **Given** um objeto de 1000 bytes **When** o pedido usa `Range: bytes=0-99` **Then** responde 206 com 100 bytes e `Content-Range`.
- **Given** o envio acima de 4,5 MB **When** chega ao emulador **Then** responde 413.

### Cenários de Teste — Backend Funcional
- **Given** a API com `FILE_STORE=local` apontando para o emulador de teste **When** autoriza e confirma um upload **Then** responde 200, igual ao comportamento com o Blob.
- **Given** `FILE_STORE=local` sem host **When** a API inicia **Then** falha com mensagem clara.

### Cenários de Teste — Backend Integração
- **Given** Postgres e Mongo via Testcontainers e o emulador em processo **When** roda o fluxo completo de upload, download com Range e exclusão **Then** todas as etapas passam sem credenciais externas.
- **Given** a mesma suíte de contrato da porta de arquivos **When** roda no emulador e no `BlobFileStore` (com credencial de teste, se existir) **Then** os resultados são iguais.

### Cenários de Teste — E2E (API real)
- **Given** o `docker/compose.app.yml` local, o emulador e a API no ar **When** o teste envia, baixa com `Range`, exclui e chama as rotas do cron **Then** cada etapa responde como no UC-01, UC-02, UC-04, UC-06 e UC-07.
- **Given** o ambiente zerado **When** o teste lista as músicas **Then** a lista está vazia.
