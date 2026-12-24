## Context

**Estado atual (verificado no código):**

- As telas leem dados por `fetchChoir`, `fetchPresentations`, `fetchSongs` e `fetchNotices` em `apps/web/src/presentation/lib/api-client.ts`. Todas passam por `fetchJsonWithOfflineFallback`: rede primeiro, com `cache: "no-store"`. O cache em localStorage (`choirmember_v3_cache_*`) só entra quando a chamada falha e `navigator.onLine` é `false`.
- As telas fazem `setLoading(true)` e mostram `ListSkeleton` até a resposta. Exemplo: `LibraryPage.tsx`.
- Existe uma camada com IndexedDB (`choirmember_db_v1`, `DB_VERSION` 1, stores `corais`, `apresentacoes`, `musicas`, `arquivos_blobs`) e repositórios `Http*` + `IndexedDb*`. Só `ThemeOrganizerSection` consome `di/container.ts`. Os repositórios `Http*` são rede primeiro e só leem o cache quando a rede falha.
- **Os repositórios `Http*` não seguem o contrato real da API.** Eles esperam array puro, usam `PUT`, e filtros como `?choirId=`, `?id=`, `?slug=`. A API Rust devolve envelopes (`{ "songs": [...] }`, `{ "presentations": [...] }`, `{ "notices": [...] }`, `{ "choir": ... }`) e registra `POST /api/songs`, `GET/PATCH/DELETE /api/songs/{id}`, `GET/POST/DELETE /api/presentations` (delete por `?id=`), `GET/POST/DELETE /api/notices` e `GET/POST/PATCH /api/choir` (`catalog_routes.rs`, `songs.rs`, `presentations.rs`). Eles só funcionam hoje porque o `catch` cai no IndexedDB.
- **A resposta da API depende da visão da sessão.** `GET /api/songs` devolve todas as músicas ao regente (a lixeira só com `includeTrash` ou `trashOnly`) e só as músicas legíveis, com arquivos ativos, ao coralista. O parâmetro `audience=chorister` força a visão do coralista (comentário em `songs.rs` e `presentations.rs`; a função `conductor_view` não foi lida por inteiro).
- O service worker mantém `/api/*` em GET como `NetworkOnly` (`runtime-caching.ts`). O código da API não define `Cache-Control` nem `ETag`. Os headers reais das respostas no Vercel não foram verificados.
- A sessão é encerrada por `logout` (`use-user-role.ts`), por `sessionExpired` do worker e pelo overlay de bloqueio (`SessionLifecycle.tsx`). Uma conta de regente alterna o modo (`conductor` e `chorister`) por `POST /api/auth/mode`, sem encerrar a sessão.
- `AppHeader` é `sticky top-0 z-40` e já é usado pelas telas de lista. Ele renderiza o `OfflineBanner` (amarelo) e o `PinModal`.
- `fake-indexeddb`, Vitest, jsdom e Testing Library já estão em `devDependencies`. Os E2E rodam com Playwright e `run-e2e.mjs`.

**Pedido (decisões do usuário):** migrar as telas para use cases e repositórios, ler o IndexedDB primeiro, revalidar só se o cache tem mais de 30 s, barra fina no topo, skeleton só sem cache, sem bloquear a tela, cobrindo todas as telas que usam `fetch*`.

## Goals / Non-Goals

**Goals:**
- Mostrar a lista do IndexedDB na hora e revalidar em segundo plano (TTL de 30 s) em todas as telas que usam `fetch*`.
- Tornar o IndexedDB a única camada de cache de dados (sem cache HTTP e sem localStorage).
- Refletir itens apagados no servidor e gravações confirmadas.
- Não vazar cache entre visões (regente e coralista). O cache não é apagado no logout.
- Indicador de atualização global, acessível e traduzido.

**Non-Goals:**
- Mudar a API Rust, endpoints ou `Cache-Control` do servidor.
- Mudar o service worker (`/api/*` segue `NetworkOnly`).
- Cache de arquivos de música (Cache Storage) e Vercel Blob.
- Fila de gravações offline e sincronização em tempo real entre aparelhos.
- Cache de `fetchStorageUsage` e de `getChoristerProfile`.
- Flag do regente para o aparelho do coralista limpar ou manter os arquivos que não estão ativos (hoje `syncChoristerFiles` sempre limpa). **Decidido pelo usuário (2026-12-21):** vira uma change separada, com padrão **limpar**. Exige migração de banco (coluna em `choirs`), API Rust, controle em Configurações e mudança em `offline-files.client.ts`. Fora desta change.

## Decisions

### D1. Cache por snapshot de consulta, num store novo

Criar o store `snapshots` com `keyPath: "key"` e registros `{ key, data, savedAt }`. Cada consulta tem um registro: a lista completa devolvida pela API. A leitura devolve `data` e usa `savedAt` para o TTL.

**Por quê:** o requisito é substituir o conjunto e remover o que o servidor não devolve mais. Um registro por consulta troca tudo numa única escrita atômica e cobre `songs`, `songs_trash` e `notices` sem store novo por entidade.

**Alternativas:**
- *Upsert por entidade nos stores existentes (`musicas`, etc.).* Rejeitada: um item apagado no servidor continuaria no cache, e `trashOnly`, `includeTrash` e `audience` não cabem num store só por id.
- *Reaproveitar os stores `corais`, `apresentacoes`, `musicas`.* Rejeitada pelo mesmo motivo. Os stores antigos ficam como estão (ver Open Questions Q6).

### D2. Chave do snapshot inclui a visão e os parâmetros da consulta

`key = "<visão>:<recurso>:<parâmetros ordenados>"`, por exemplo `conductor:songs:includeTrash=true`, `chorister:songs:` e `conductor:songs:trashOnly=true`. A visão é `conductor` ou `chorister`, igual à regra de `conductor_view` da API.

**Por quê:** a API devolve dados diferentes por visão, então um snapshot da visão regente nunca pode atender a visão coralista. Com a visão na chave, a troca de modo não precisa apagar nada, e o regente que volta ao modo regente reaproveita o cache dele.

**Alternativa:** apagar os snapshots a cada troca de modo. Mais simples, mas joga fora cache válido. Ver Q10.

### D3. Leitura stale-while-revalidate como `AsyncGenerator`

Os repositórios de leitura expõem `read(...)` como `AsyncGenerator<SwrResult<T>>`. O gerador entrega primeiro o snapshot (se existir, `source: "cache"`) e depois, se o snapshot tem mais de 30 s ou não existe, o resultado da rede (`source: "network"`). Os use cases repassam o gerador. Um hook de apresentação consome os resultados e atualiza o estado.

**Por quê:** "cache e depois rede" é uma sequência, o gerador cancela com `return()` quando a tela sai (UC-01, 8a) e não prende o domínio a React.

**Alternativas:** callback `onUpdate` (mais difícil de cancelar e testar), dois métodos `peek()` e `fetch()` (espalha a regra de TTL pelas telas) e uma biblioteca de dados (nova dependência, fora do pedido). Ver Q15 para a aprovação do contrato.

### D4. Repositórios `Http*` reescritos sobre o contrato real

Reescrever `HttpChoirRepository`, `HttpPresentationRepository`, `HttpSongRepository` e criar `HttpNoticeRepository` com cache: parse dos envelopes (`{ songs }`, `{ presentations }`, `{ notices }`, `{ choir }`), `GET` com `cache: "no-store"`, tratamento de 401 por `UnauthorizedSessionError` e `OPEN_PIN_MODAL_EVENT` (hoje em `api-client.ts`) e as rotas e métodos reais. As interfaces de domínio (`ISongRepository` e as demais) hoje têm assinaturas como `listByChoir(choirId, onlyPublished)` e `findById`; a API infere o coral pela sessão, então as interfaces precisam ser reformatadas para refletir a leitura real. Os use cases mantêm os nomes e mudam os parâmetros.

**Por quê:** a migração para repositórios (decisão do usuário) só funciona sobre o contrato verdadeiro. Sem isso, as telas cairiam sempre no `catch`.

**Alternativa:** manter as telas em `api-client.ts` com cache IndexedDB. Rejeitada pelo usuário.

### D5. Contador global de revalidações e `RefreshBar` no `AppHeader`

Um store em módulo (`refresh-status.store.ts`, com `subscribe` e `getSnapshot` para `useSyncExternalStore`) conta as revalidações em andamento. O gerador do D3 incrementa ao iniciar e decrementa ao terminar, falhar ou ser cancelado. O `RefreshBar` dentro do `AppHeader` lê o contador.

**Por quê:** 12 telas usam o `AppHeader`. Um store global evita passar `revalidating` por props em cada tela e cobre o `ProfileMenu`, que lê o coral dentro do header. A barra é absoluta na borda do header, sem reflow.

**Alternativa:** cada tela renderiza a própria barra. Rejeitada: 12 cópias e risco de divergir.

### D6. IndexedDB como única camada de cache de dados

- Revalidação sempre com `cache: "no-store"`.
- O service worker continua `NetworkOnly` em `/api/*`.
- Remover `readCache`, `writeCache` e `CACHE_PREFIX` do `api-client.ts` e apagar as chaves `choirmember_v3_cache_*` uma vez no primeiro start (UC-07).

**Por quê:** duas camadas desfariam o TTL de 30 s e poderiam mostrar dado de outra sessão.

### D7. Versão 2 do banco, só aditiva

`DB_VERSION = 2`. `onupgradeneeded` cria o store `snapshots` e não toca nos stores existentes. `onversionchange` fecha a conexão aberta, e `onblocked` faz o app seguir sem cache (lê da rede).

**Por quê:** upgrade aditivo não perde dados e não exige migração de registros.

### D8. O cache não é apagado no fim da sessão

Logout, `sessionExpired` e o overlay de bloqueio **não** apagam os snapshots. O isolamento entre regente e coralista vem da visão na chave (D2): a visão coralista nunca lê os snapshots da visão regente.

**Por quê:** decisão do usuário ("cache é cache"). Apagar no logout joga fora cache válido, e quem volta ao mesmo aparelho perderia a abertura instantânea.

**Trade-off:** os snapshots da visão regente (rascunhos e lixeira) continuam no IndexedDB do aparelho depois do logout. Eles só aparecem na tela com sessão de regente em modo regente, mas quem abrir as ferramentas do navegador pode lê-los. Registrado em Risks.

### D9. Contagem de revalidações em voo e TTL

Constantes em `domain/constants` (`SNAPSHOT_TTL_MS = 30_000`). A comparação é `idade > 30_000` para revalidar, então exatamente 30 s não revalida (spec: "30 segundos ou menos").

### D10. Ordem de migração das telas

Uma tela ou grupo por vez, cada um com commit: Início (`use-home-data.ts`), Repertório, Biblioteca e Nova música, Apresentações e Detalhe de apresentação, Detalhe de música, Lixeira e Avisos, Gerenciar, Configurações e `ProfileMenu`. `api-client.ts` mantém mutações, upload, arquivos e importação. As funções de leitura saem no fim.

### D11. Depois de gravar, o cache recebe o dado que o regente já tem

Quando a API confirma uma gravação, o use case grava no IndexedDB, nos snapshots afetados, o dado que o regente já tem no navegador. Não há `GET` depois do `POST` e o item devolvido pela API não é usado.

**Por quê:** decisão do usuário. O regente já tem o dado (campos e arquivos convertidos pelo WebAssembly); buscar de volta o que ele acabou de enviar não faz sentido. Outros navegadores e aparelhos recebem a mudança pela revalidação de 30 s.

**Alternativas rejeitadas pelo usuário:** aplicar o item devolvido pela API; invalidar o snapshot e buscar de novo.

### D12. Alerta "Tela atualizada"

O leitor SWR emite um evento quando a resposta da rede chega e atualiza uma tela que mostrava o cache. Um componente `UpdatedAlert` (não modal, `role="status"`, 3 s) escuta esse evento. Texto em `states.screenUpdated` (3 idiomas).

## Risks / Trade-offs

- **[Dado local difere do servidor depois de gravar]** (`updatedAt`, `status` e metadados de arquivo são calculados pela API) → a revalidação seguinte corrige em até 30 s; ver Q22.
- **[Repositórios `Http*` com contrato errado]** → reescrever sobre o contrato real, com testes que usam as formas reais de resposta (fixtures copiadas dos `json!` dos handlers) e um E2E por tela contra a API real.
- **[Cache HTTP do navegador devolve dado velho]** → `cache: "no-store"` em toda revalidação, com teste que falha se faltar; verificar os headers reais no Vercel (Q11).
- **[Item apagado no servidor continua no cache]** → substituir o snapshot por consulta; teste de remoção (UC-03).
- **[Snapshots da visão regente ficam no aparelho depois do logout]** → a visão coralista não os lê (chave por visão, D2); quem abrir as ferramentas do navegador consegue ler. Aceito pelo usuário (D8); E2E de troca de papel e de logout (UC-06).
- **[Duas emissões na mesma tela (cache e rede)]** → efeitos colaterais que hoje rodam uma vez por carga podem rodar duas vezes. `useHomeData` chama `registerHomeVisit(songs)`, que não li; pode contar a visita duas vezes. Ver Q14.
- **[Mudança do regente chega ao coralista em até 30 s]** → consequência do TTL de 30 s decidido pelo usuário. Invalidar o cache local no aparelho do regente após gravação.
- **[Falha de gravação no IndexedDB (quota, modo privado)]** → a tela mostra a resposta da rede mesmo assim, sem erro bloqueante (UC-03 3a, UC-07 2b).
- **[Upgrade bloqueado por outra aba]** → o app segue sem cache e lê da rede (D7).
- **[Esforço maior que o estimado]** → migra 12 telas e 4 repositórios sobre o contrato real. Mitigação: grupos pequenos com commit e testes por grupo.

## Migration Plan

1. Subir `DB_VERSION` para 2 com o store `snapshots` (aditivo). Os stores antigos ficam intactos.
2. Entregar a camada nova (snapshot store, leitor SWR, store de status, repositórios) sem trocar nenhuma tela.
3. Migrar as telas em grupos, cada uma lendo pelos use cases.
4. No primeiro start após a atualização, apagar as chaves `choirmember_v3_cache_*`.
5. Remover as funções de leitura do `api-client.ts` e o código morto no fim.

**Rollback:** reverter o PR. Um aparelho que já subiu o banco para a versão 2 não abre mais com o app antigo, que pede a versão 1: o `indexedDB.open` falha com `VersionError`. Nesse caso o usuário precisa limpar os dados do site. Aceito pelo usuário (Q16).

## Open Questions

Todas as questões estão resolvidas. As marcadas "Aceito pelo usuário (2026-12-21)" eram propostas minhas e o usuário as aceitou como estavam.

- **Q1. Depois de gravar.** **Resolvida pela Q20.** O usuário rejeitou "aplicar o item devolvido pela API" e "invalidar e buscar de novo" (o áudio já sai convertido para m4a pelo WebAssembly e o regente já tem o dado). O usuário também citou, para depois e fora desta change, um mecanismo de aviso de mudanças entre usuários (tabela de mensagens, Firebase ou Pub/Sub); por enquanto não quer Pub/Sub.
- **Q2. Lista que muda com o usuário lendo.** **Decidido pelo usuário:** a lista troca sozinha, na hora, preservando a rolagem. Além disso, um alerta curto (não é modal) de 3 segundos informa que a tela foi atualizada, porque o usuário precisa saber que atualizou. Falta definir quando o alerta aparece (ver Q19).
- **Q3. Sem rede (`navigator.onLine` falso).** **Aceito pelo usuário (2026-12-21):** tentar a chamada mesmo assim; se falhar, a tela segue com o cache. O `OfflineBanner` existente é o aviso de offline; não há aviso novo.
- **Q4. Depois de renovar a sessão pelo PIN.** **Aceito pelo usuário (2026-12-21):** revalidar na próxima abertura da tela.
- **Q5. Timeout da revalidação.** **Aceito pelo usuário (2026-12-21):** sem timeout nesta change; a tela nunca bloqueia, então a barra pode ficar até a rede responder.
- **Q6. Stores antigos (`corais`, `apresentacoes`, `musicas`):** manter sem uso, migrar ou remover? **Verificado:** `arquivos_blobs` é usado por `indexeddb-file.storage.ts`, então fica. Pelo que li, os três stores de dados só são usados pelos repositórios `IndexedDb*` (não rodei uma busca exaustiva por `STORES.CORAIS`, `APRESENTACOES` e `MUSICAS`). **Aceito pelo usuário (2026-12-21):** manter todos e remover os três de dados em uma change futura.
- **Q7. Logout em outra aba.** **Sem objeto (consequência da D8):** como o logout não apaga o cache, não há o que sincronizar entre abas. Nenhum `BroadcastChannel` nesta change.
- **Q8. Deduplicar chamadas iguais em voo.** **Aceito pelo usuário (2026-12-21):** manter a deduplicação (UC-03, 1a).
- **Q9. Detalhe de item que sumiu do servidor.** **Aceito pelo usuário (2026-12-21):** mostrar o estado de não encontrado, igual ao 404 atual.
- **Q10. Cache no logout e na troca de papel.** **Decidido pelo usuário:** o cache não é apagado no logout nem na sessão expirada ("cache é cache"). A visão na chave do snapshot isola regente e coralista. Também: como o coral é identificado na chave. **Verificado em `catalog_common.rs`:** `query_choir_id` devolve o `choirId` da query (sem espaços) ou `"default"`; os clientes atuais não enviam `choirId`, então o id do coral só entra na chave se a tela enviar o parâmetro. `conductor_view` é verdadeira só quando a sessão tem `role` e `mode` de regente e a query não traz `audience=chorister`. Ou seja, a visão regente depende do modo, e a troca de modo muda a resposta da API.
- **Q11. Headers reais de `Cache-Control` da API no Vercel.** **Verificado em 2026-12-21** com `GET` sem credenciais em `/api/health` (200) e `/api/songs` (401): ambos devolvem `Cache-Control: public, max-age=0, must-revalidate`, `Vary: origin` e `X-Vercel-Cache: MISS`, sem `ETag` nem `Last-Modified`. Com `max-age=0`, o cache HTTP do navegador não serve a resposta sem revalidar. Não verifiquei a resposta autenticada 200 de `/api/songs`, que pode ter headers diferentes. Decisão mantida: `cache: "no-store"` na revalidação, porque o `public` numa resposta que muda por sessão não é confiável.
- **Q12. Primeiro acesso.** **Decidido pelo usuário:** só o skeleton, sem a barra.
- **Q13. Arquivos de música baixados (Cache Storage).** **Aceito pelo usuário (2026-12-21):** fora de escopo e sem mudança; não são apagados no logout, como o resto do cache (D8).
- **Q14. Efeitos colaterais por carga** (`registerHomeVisit` em `useHomeData`, e outros): rodar só na primeira emissão, só na emissão da rede, ou em ambas? **Verificado em `song-news.client.ts` e `song-news.service.ts`:** `registerHomeVisit` grava `lastVisit = agora` a cada chamada, e `registerVisit` marca "áudio novo" quando `uploadedAt > lastVisit`. Se rodar na emissão do cache (que pode estar velho), `lastVisit` avança antes de a rede trazer o áudio novo, e a novidade se perde. **Aceito pelo usuário (2026-12-21):** rodar só na emissão da rede; sem emissão da rede (offline), `registerHomeVisit` não roda.
- **Q15. Contrato dos use cases.** **Decidido pelo usuário:** `AsyncGenerator` (D3).
- **Q16. Rollback do `DB_VERSION`.** **Aceito pelo usuário (2026-12-21):** subir para a versão 2; o rollback exige limpar os dados do site.
- **Q17. Apresentações e vínculos de músicas.** **Aceito pelo usuário (2026-12-21):** o vínculo grava a música no snapshot `songs` (e `presentations` se a API mudar a apresentação); a task do grupo 5 confirma na API antes de implementar e reescreve o use case sobre o contrato real. **Verificado em `link-songs-to-presentation.usecase.ts`:** o vínculo grava `song.presentationId` de cada música por `songRepo.save`, então afeta o snapshot de `songs`. O use case não altera `presentation.songs[]`. Não li o serviço da API, então não sei se a API muda a apresentação ao receber `presentationId` na música. **Achado extra:** esse use case usa `findById` e `save` dos repositórios `Http*` antigos, que não seguem o contrato real. Pelo código, ele provavelmente já falha contra a API real (não executei).
- **Q18. Rotas reais.** **Resolvida (verificado em `AppRoutes.tsx`):** `/` Início, `/repertorio`, `/biblioteca`, `/biblioteca/nova`, `/biblioteca/:id`, `/apresentacoes`, `/apresentacoes/:id`, `/gerenciar`, `/configuracoes`, `/lixeira` e `/recados` (Avisos).
- **Q19. Alerta de 3 s "Tela atualizada" (vindo da Q2).** **Decidido pelo usuário:** quando a resposta da rede chega, atualiza o cache e atualiza a tela que mostrava o cache, o app mostra o alerta, mesmo que a resposta demore 30 ms ou 1 s. Interpretação minha, a confirmar na revisão: o alerta aparece também quando a resposta é igual ao cache, e não aparece no primeiro acesso (tela com skeleton, sem cache para trocar). Texto, posição e componente (talvez `FeedbackBanner`, que não li) ficam para o `ux-design.md`.
- **Q20. Depois de gravar (resolve a Q1).** **Decidido pelo usuário:** nada de invalidar nem de buscar de novo. O regente já tem o dado no navegador (campos e arquivos já convertidos pelo WebAssembly); o app grava no IndexedDB esse dado que ele já tem, junto com o envio à API. Outro navegador ou aparelho recebe a mudança pela revalidação normal. Falta definir se a gravação renova o timestamp do snapshot (Q22).
- **Q22. A gravação local renova o `savedAt` do snapshot?** **Aceito pelo usuário (2026-12-21):** não renova, porque o dado local pode diferir do servidor (campos calculados pela API, como `updatedAt` e `status`), e a revalidação seguinte corrige.
- **Q21. Avisos (`/api/notices`, rota `/recados`).** **Decidido pelo usuário:** tudo tem cache, inclusive os avisos. A única mudança é ler primeiro do cache enquanto busca na API. O escopo da change não muda. Um mecanismo futuro de aviso de mudanças entre usuários (tabela de mensagens, Firebase ou Pub/Sub) fica fora desta change.
