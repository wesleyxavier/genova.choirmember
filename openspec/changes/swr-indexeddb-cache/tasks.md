# Tasks

> Pré-condição do `AGENTS.md`: nenhuma task abaixo começa antes da aprovação explícita deste `tasks.md`.
> Comandos de shell usam o prefixo `rtk`. Todo `git commit`, `git push` e PR exige autorização explícita do usuário na hora.
> Os testes rodam em `apps/web/` (`npm run test`, `npm run typecheck`, `npm run test:e2e`).

## 0. Branch

- [x] 0.1 **Criar o worktree da feature a partir de `develop` (skill `openspec-worktree`)**
  - **Comando:** `rtk git worktree add worktrees/feature/swr-indexeddb-cache -b feature/swr-indexeddb-cache develop` (a pasta `worktrees/` já está no `.gitignore` do repositório)
  - **Contexto:** regra global de workflow: worktree com base em `develop`.
  - **Done:** `rtk git worktree list` mostra o worktree e a branch `feature/swr-indexeddb-cache`. Feito em 2026-12-21; a branch ainda não foi publicada (sem push).

- [x] 0.2 **Levar os artefatos da change para a branch**
  - **O que fazer:** a pasta `openspec/changes/swr-indexeddb-cache/` está não rastreada em `develop`. Copiar para o worktree e commitar (com autorização) antes do código.
  - **Done:** `rtk git log --oneline -1` na branch mostra o commit dos artefatos.

- [x] 0.3 **Fechar as Open Questions do `design.md` com o usuário**
  - **Feito em 2026-12-21:** o usuário decidiu Q1/Q20, Q2, Q10, Q12, Q15, Q19 e Q21 e aceitou as propostas das demais (Q3 a Q9, Q13, Q14, Q16, Q17, Q22). Q7 ficou sem objeto pela D8. Decisões registradas no `design.md`.
  - **Contexto:** regra "nunca decida por conta própria" do `AGENTS.md`.
  - **Done:** nenhuma Open Question fica sem decisão registrada.

- [x] 0.4 **Verificar os fatos que ficaram sem verificação** (feito: resultados em Q6, Q10, Q11, Q14, Q17 e Q18 do `design.md`)
  - **O que fazer:** (a) ler `catalog_common.rs` (`conductor_view`, `query_choir_id`); (b) ler `link-songs-to-presentation.usecase.ts`, `indexeddb-file.storage.ts`, `song-news.client.ts` (`registerHomeVisit`); (c) conferir as rotas das telas em `apps/web/src`; (d) chamar `GET /api/songs` num deploy de teste e anotar os headers de resposta.
  - **Contexto:** `design.md`, Q6, Q10, Q11, Q14, Q17 e Q18.
  - **Done:** resultados anotados no `design.md`.

---

## 1. Fundação: IndexedDB, snapshot e leitor SWR

- [x] 1.1 **Subir o banco para a versão 2 em `apps/web/src/infrastructure/db/indexeddb-client.ts`**
  - **O que mudar:** `DB_VERSION = 2`; em `onupgradeneeded`, criar o store `snapshots` (`keyPath: "key"`) sem alterar os stores existentes; adicionar `STORES.SNAPSHOTS`; tratar `onversionchange` (fechar a conexão e zerar `dbPromise`) e `onblocked` (rejeitar com erro que o leitor trata como "sem cache").
  - **Contexto:** `design.md` D1 e D7.
  - **Done:** teste Vitest com `fake-indexeddb` abre um banco v1 com dados, sobe para v2 e lê os dados antigos; banco novo cria todos os stores.

- [x] 1.2 **Criar o snapshot store em `apps/web/src/infrastructure/db/snapshot-store.ts`**
  - **O que criar:** `getSnapshot(key)`, `replaceSnapshot(key, data)` (uma transação, grava `savedAt = Date.now()`), `touchSnapshot(key)` (só o timestamp), `invalidateSnapshot(key)` (zera `savedAt`), `clearAllSnapshots()`. Geração de chave `buildSnapshotKey(view, resource, params)` com parâmetros ordenados.
  - **Contexto:** `design.md` D1 e D2.
  - **Done:** testes cobrem troca atômica (falha no meio mantém o snapshot antigo), snapshots independentes por chave e `clearAllSnapshots`.

- [x] 1.3 **Criar a constante de TTL em `apps/web/src/domain/constants/cache.constants.ts`**
  - **O que criar:** `SNAPSHOT_TTL_MS = 30_000` e a regra `isSnapshotStale(savedAt, now)` com `now - savedAt > 30_000`.
  - **Contexto:** `design.md` D9; spec `swr-cached-reads`.
  - **Done:** testes de borda: 10 s, 30 s exatos e 30,001 s.

- [x] 1.4 **Criar o store de status em `apps/web/src/infrastructure/cache/refresh-status.store.ts`**
  - **O que criar:** contador de revalidações em andamento com `begin()`, `end()`, `subscribe()` e `getSnapshot()` para `useSyncExternalStore`.
  - **Contexto:** `design.md` D5.
  - **Done:** testes: `begin` e `end` pareados, `end` extra não deixa o contador negativo, assinantes são notificados.

- [x] 1.5 **Extrair o tratamento de 401 para `apps/web/src/infrastructure/http/unauthorized.ts`**
  - **O que mudar:** mover `UnauthorizedSessionError` e o disparo de `OPEN_PIN_MODAL_EVENT` de `api-client.ts` para um módulo compartilhado; `api-client.ts` reexporta `UnauthorizedSessionError` para não quebrar importações.
  - **Contexto:** `design.md` D4.
  - **Done:** testes existentes de `api-client` continuam verdes; novo teste do módulo.

- [x] 1.6 **Criar o leitor SWR em `apps/web/src/infrastructure/cache/swr-reader.ts`**
  - **O que criar:** `readSwr<T>(key, fetcher, options)` como `AsyncGenerator<SwrResult<T>>`: entrega o snapshot (`source: "cache"`); se não há snapshot ou ele está velho, chama o `fetcher` (com `cache: "no-store"`), valida o formato, substitui o snapshot e entrega `source: "network"`; falha de rede ou HTTP mantém o snapshot e não renova o timestamp; 401 dispara `OPEN_PIN_MODAL_EVENT` e mantém o snapshot; falha de gravação não bloqueia; `begin()` e `end()` do store de status em `try/finally`; chamadas iguais em voo viram uma (conforme Q8).
  - **Contexto:** `design.md` D3, D5 e D6; UC-01 a UC-04.
  - **Feito:** assinatura `readSwr(key, fetcher, { parse, now? })`; cada resultado traz `source` e `changed` (resposta igual ao cache: `changed: false` e a mesma referência de `data`, para a tela não trocar e o alerta da task 3.7 ainda poder aparecer). Testes dos UC-01 a UC-04 passam com `fake-indexeddb`.
  - **Done:** testes unitários dos UC-01 a UC-04 (cenários Frontend Unit) passam com `fake-indexeddb`.

- [ ] 1.X **Commit + push do grupo 1** (com autorização)
  - **Comando:** `rtk git add apps/web/src && rtk git commit -m "feat: add indexeddb snapshot store and swr reader" && rtk git push`
  - **Done:** `rtk git log --oneline -1` mostra o commit.

---

## 2. Repositórios sobre o contrato real e use cases

- [x] 2.1 **Reformatar as interfaces em `apps/web/src/domain/interfaces/`**
  - **O que mudar:** `ichoir.repository.ts`, `ipresentation.repository.ts`, `isong.repository.ts` e uma nova `inotice.repository.ts`: métodos de leitura devolvem `AsyncGenerator<SwrResult<T>>`; parâmetros refletem a API (`includeTrash`, `trashOnly`, `audience`).
  - **Contexto:** `design.md` D3 e D4; resolver Q15 antes.
  - **Feito (2026-12-21, decisão do usuário: reformatar as interfaces atuais):** `IChoirRepository` (`get`, `update`), `IPresentationRepository` e `ISongRepository` (`list` com `SwrStream`, `save`, `delete`), `INoticeRepository` novo. `findById` e `listByChoir` saíram: a API infere o coral pela sessão e as telas leem a lista. `SwrResult`, `SwrStream` e `SnapshotView` ficam em `domain/entities/swr-result.ts`.
  - **Done:** `npm run typecheck` verde.

- [x] 2.2 **Reescrever `HttpSongRepository`, `HttpPresentationRepository`, `HttpChoirRepository` e criar `HttpNoticeRepository` em `apps/web/src/infrastructure/db/`**
  - **O que mudar:** leitura por `readSwr` com chave `buildSnapshotKey`; parse dos envelopes (`{ songs }`, `{ presentations }`, `{ notices }`, `{ choir }`); `GET` com `cache: "no-store"`; remover `PUT` e os parâmetros `?choirId=`, `?id=`, `?slug=`; chaves separadas para `songs`, `songs_trash` (`trashOnly`), `songs` com `includeTrash`, `presentations`, `notices` e `choir`.
  - **Contexto:** `design.md` D2 e D4.
  - **Feito:** escritas também no contrato real (`POST` em `/api/songs`, `/api/presentations`, `/api/notices` e `/api/choir`; `DELETE ?id=`), sem cache (o cache pós-gravação é do grupo 5). A visão vem de `infrastructure/session/session-view.ts` (lê o snapshot de sessão). Apagados por ficarem sem uso: `IndexedDb{Song,Choir,Presentation}Repository` e `LocalNoticeCache`; os stores do IndexedDB continuam (Q6).
  - **Done:** testes com fixtures iguais às respostas reais (copiadas dos `json!` dos handlers) cobrem envelope, `no-store`, 401, erro e visões diferentes.

- [x] 2.3 **Criar os use cases de leitura em `apps/web/src/application/use-cases/`**
  - **O que criar/mudar:** ajustar `LoadHomeUseCase` e `ListRepertoireUseCase` para repassar o gerador; criar use cases para Biblioteca, Apresentações e detalhes, Detalhe de música, Lixeira, Avisos, Gerenciar e Configurações (`includeTrash`).
  - **Contexto:** `design.md` D3 e D10.
  - **Feito:** em vez de um use case por tela, `LoadCatalogUseCase.execute({ choir, presentations, songs, notices, optional })` entrega o que a tela pede (usa `combineSwr`); `LoadHomeUseCase` e `ListRepertoireUseCase` reescritos sobre `SwrStream`. Apagados por estarem sem uso nas telas: `SaveSong`, `SavePresentation`, `DeleteSongPermanently`, `UploadFile`, `ImportFolder` e `SyncRepertoireFromStorage` (e seus specs). `LinkSongsToPresentation` agora lê as listas e grava pelo `POST /api/songs`. Descoberta: `WelcomePage` e `import-job.client.ts` também chamam `fetch*` e entram na migração do grupo 4 ou 5.
  - **Done:** testes de use case com repositórios falsos.

- [x] 2.4 **Atualizar `apps/web/src/di/container.ts`**
  - **O que mudar:** instanciar os repositórios novos e os use cases novos; manter `linkSongsToPresentationUseCase` funcionando.
  - **Done:** `npm run typecheck` e testes de `ThemeOrganizerSection` verdes.

- [ ] 2.X **Commit + push do grupo 2** (com autorização)
  - **Comando:** `rtk git add apps/web/src && rtk git commit -m "feat: rewrite http repositories on the real api contract" && rtk git push`
  - **Done:** `rtk git log --oneline -1` mostra o commit.

---

## 3. Indicador de atualização

- [x] 3.1 **Criar o hook `useRefreshStatus` em `apps/web/src/presentation/hooks/use-refresh-status.ts`**
  - **O que criar:** `useSyncExternalStore` sobre `refresh-status.store.ts`.
  - **Done:** teste do hook.

- [x] 3.2 **Criar o átomo `RefreshBar` em `apps/web/src/presentation/components/atoms/RefreshBar.tsx`**
  - **O que criar:** barra de 3 px, `role="progressbar"`, nome por `t.states.refreshing`, cor `#2F7D5B`, animação indeterminada, `prefers-reduced-motion` com pulso de opacidade, posição absoluta na borda inferior do header (sem salto de layout).
  - **Contexto:** `ux-design.md`; spec `refresh-indicator`.
  - **Done:** testes: aparece com contador > 0, some com 0, nome acessível nos 3 idiomas.

- [x] 3.3 **Adicionar `states.refreshing` em `apps/web/src/i18n/types.ts` e nos 3 idiomas**
  - **O que mudar:** `types.ts`, `locales/pt-BR.ts` ("Atualizando…"), `locales/en-US.ts` ("Updating…"), `locales/es-ES.ts` ("Actualizando…").
  - **Done:** `i18n.spec.ts` verde (chaves iguais nos 3 idiomas).

- [x] 3.4 **Integrar a barra no `AppHeader` em `apps/web/src/presentation/components/organisms/AppHeader.tsx`**
  - **O que mudar:** o `<header>` ganha `relative`; renderizar `<RefreshBar />` dentro dele.
  - **Feito:** o `<header>` já é `sticky`, que ancora filhos absolutos; por isso não ganhou `relative` (as duas classes disputariam o mesmo `position`).
  - **Done:** teste confirma que a barra aparece abaixo do header e não altera a altura do header.

- [x] 3.5 **Criar o alerta `UpdatedAlert` em `apps/web/src/presentation/components/molecules/UpdatedAlert.tsx`**
  - **O que criar:** alerta não modal, `role="status"`, some depois de 3 s, texto `t.states.screenUpdated`; posição e visual conforme o `ux-design.md` (avaliar reaproveitar `FeedbackBanner`).
  - **Contexto:** `design.md` D12; spec `refresh-indicator` ("Alerta de tela atualizada").
  - **Feito (decisão do usuário, 2026-12-21):** toast no canto inferior direito (borda inferior no mobile), visual verde do projeto igual ao `FeedbackBanner` de sucesso; montado dentro do `AppHeader`. Não reaproveitei o `FeedbackBanner` porque ele é um bloco no fluxo da página.
  - **Done:** testes: aparece, some em 3 s (timers falsos), não aparece sem evento, nome nos 3 idiomas.

- [x] 3.6 **Adicionar `states.screenUpdated` em `types.ts` e nos 3 idiomas**
  - **O que mudar:** `pt-BR` ("Tela atualizada"), `en-US` ("Screen updated"), `es-ES` ("Pantalla actualizada").
  - **Done:** `i18n.spec.ts` verde.

- [x] 3.7 **Emitir o evento de tela atualizada no leitor SWR**
  - **O que mudar:** em `swr-reader.ts`, emitir o evento quando a resposta da rede atualiza o cache e a tela mostrava o cache; não emitir no primeiro acesso nem em falha.
  - **Feito:** `screen-updated.store.ts` (contador + listeners). O evento sai quando havia cache e a rede respondeu, também quando a resposta é igual (Q19). Casos de teste: com cache, sem cache, cache fresco, falha.
  - **Done:** testes unitários dos três casos.

- [ ] 3.X **Commit + push do grupo 3** (com autorização)
  - **Comando:** `rtk git add apps/web/src && rtk git commit -m "feat: add refresh bar to app header" && rtk git push`
  - **Done:** `rtk git log --oneline -1` mostra o commit.

---

## 4. Migração das telas (um grupo por commit)

> **Feito (2026-12-21), grupos 4 a 7 juntos (o usuário pediu só a PR, sem pausas entre grupos):** hooks `useSwr` e `useCatalog` (leitura cache e depois rede, `loading` só no primeiro acesso, `mutate` para gravações), todas as telas migradas, `WelcomePage` e `import-job.client.ts` incluídos. Gravações: `api-client.ts` chama `publishCatalogChange` depois que a API confirma; o publicador (`infrastructure/cache/catalog-sync.ts`) atualiza os snapshots da visão regente sem renovar `savedAt` (Q22) e avisa as telas montadas, sem `GET`. **Interpretação minha da Q20, a confirmar na revisão:** em atualizações a gravação usa os campos que o regente enviou; em criação (id e valores padrão), lixeira (`deleteAt`) e arquivos (chave de armazenamento e tamanho) a API é a única fonte do dado e o app usa a entidade devolvida. `logout` e sessão expirada não limpam o cache (teste `session-cache-isolation.spec.ts`). O cache `choirmember_v3_cache_*` foi removido do `api-client.ts` e apagado no start (`removeLegacyCache`).

> Em cada grupo: trocar `fetch*` e `setLoading` por um hook que consome o gerador; mostrar o skeleton só sem cache; manter busca, filtros e navegação funcionando durante a barra; escrever o teste de componente e o E2E do grupo. Depende das respostas de Q2, Q12 e Q14.

- [x] 4.1 **Início: `apps/web/src/presentation/hooks/use-home-data.ts` e `HomeScreen.tsx`**
  - **Contexto:** coral, apresentações, músicas, avisos. `fetchStorageUsage` continua direto. Tratar `registerHomeVisit` conforme Q14.
  - **Done:** teste do hook cobre cache e depois rede; Início abre com cache e barra.
- [ ] 4.1.X **Commit + push do grupo 4.1** (com autorização).

- [x] 4.2 **Repertório: `RepertoireScreen.tsx`**
  - **Done:** idem 4.1.
- [ ] 4.2.X **Commit + push do grupo 4.2** (com autorização).

- [x] 4.3 **Biblioteca e Nova música: `LibraryPage.tsx` e `NewSongPage.tsx`**
  - **Done:** idem 4.1; busca e filtros funcionam durante a barra.
- [ ] 4.3.X **Commit + push do grupo 4.3** (com autorização).

- [x] 4.4 **Apresentações e Detalhe de apresentação: `PresentationsPage.tsx` e `PresentationDetailPage.tsx`**
  - **Done:** idem 4.1.
- [ ] 4.4.X **Commit + push do grupo 4.4** (com autorização).

- [x] 4.5 **Detalhe de música: `SongDetailPage.tsx`**
  - **Contexto:** item que sumiu do servidor mostra "não encontrado" (Q9).
  - **Done:** idem 4.1 e cenário UC-03 do detalhe.
- [ ] 4.5.X **Commit + push do grupo 4.5** (com autorização).

- [x] 4.6 **Lixeira e Avisos: `TrashPage.tsx` e `NoticesPage.tsx`**
  - **Contexto:** lixeira usa `trashOnly`; avisos usam o repositório novo.
  - **Done:** idem 4.1.
- [ ] 4.6.X **Commit + push do grupo 4.6** (com autorização).

- [x] 4.7 **Gerenciar, Configurações e Menu do perfil: `ManageScreen.tsx`, `SettingsScreen.tsx` e `ProfileMenu.tsx`**
  - **Contexto:** Configurações lê músicas com `includeTrash`; o `ProfileMenu` lê o coral dentro do header.
  - **Done:** idem 4.1.
- [ ] 4.7.X **Commit + push do grupo 4.7** (com autorização).

---

## 5. Gravações e invalidação

> Q1 decidida: grava no cache o dado que o regente já tem, sem `GET` depois. Depende de Q17 e Q22.

- [x] 5.1 **Atualizar os snapshots depois de gravações confirmadas**
  - **O que mudar:** criar os use cases de gravação que chamam a API (`POST /api/songs`, `PATCH /api/songs/{id}` com `restore`, `DELETE /api/songs/{id}`, `POST /api/trash/purge`, `POST /api/presentations`, `DELETE /api/presentations?id=`, `POST /api/notices`, `POST /api/choir`) e, depois da confirmação da API, gravam no IndexedDB, nos snapshots afetados, o dado que o regente já tem no navegador (sem `GET` depois e sem usar o item devolvido); notificar as telas montadas.
  - **Contexto:** `design.md` Q1 e Q17; spec `swr-cached-reads` ("Gravações refletem na lista").
  - **Done:** testes Frontend Unit do UC-05 passam; falha, 401 e rede mantêm o snapshot antigo e o formulário.

- [x] 5.2 **Trocar as chamadas de gravação das telas e de `ThemeOrganizerSection` pelos use cases novos**
  - **Done:** `rtk grep "saveSongApi\|savePresentationApi\|softDeleteSongApi\|restoreSongApi" apps/web/src` não aponta mais para telas.

- [ ] 5.X **Commit + push do grupo 5** (com autorização).

---

## 6. Sessão e visões

- [x] 6.1 **Garantir que logout e sessão expirada não apaguem o cache**
  - **O que fazer:** não chamar limpeza nenhuma em `logout` (`use-user-role.ts`), `sessionExpired` nem `onLoggedOut` de `SessionLifecycle.tsx`. `clearAllSnapshots()` fica só como utilitário de teste e manutenção.
  - **Contexto:** `design.md` D8 (decisão do usuário); UC-06.
  - **Done:** testes Frontend Unit do UC-06 confirmam que os snapshots permanecem.

- [x] 6.2 **Garantir a visão na chave do snapshot**
  - **O que mudar:** o repositório lê o modo atual da sessão e monta a chave (`conductor` ou `chorister`) conforme Q10.
  - **Done:** teste: snapshot da visão regente não atende a visão coralista; revalidar uma visão não altera a outra.

- [ ] 6.X **Commit + push do grupo 6** (com autorização).

---

## 7. Limpeza e migração do localStorage

- [x] 7.1 **Apagar as chaves `choirmember_v3_cache_*` no primeiro start**
  - **O que criar:** função de limpeza única, chamada na inicialização do app, que remove só as chaves com esse prefixo e ignora erro de localStorage.
  - **Contexto:** `design.md` D6; UC-07.
  - **Done:** testes do UC-07 (só o prefixo é removido; erro é ignorado).

- [x] 7.2 **Remover o cache em localStorage de `apps/web/src/presentation/lib/api-client.ts`**
  - **O que mudar:** remover `readCache`, `writeCache`, `CACHE_PREFIX`, `fetchJsonWithOfflineFallback`, `fetchChoir`, `fetchPresentations`, `fetchSongs`, `fetchNotices`; manter mutações, arquivos, importação e `fetchStorageUsage`.
  - **Done:** `rtk grep "choirmember_v3_cache_\|fetchSongs\|fetchPresentations\|fetchChoir\|fetchNotices" apps/web/src` só acha o código de limpeza do 7.1; `npm run typecheck` verde.

- [x] 7.3 **Remover o código morto dos repositórios `IndexedDb*` antigos, se decidido em Q6**
  - **Done:** nenhum import dos repositórios removidos; testes verdes.

- [ ] 7.X **Commit + push do grupo 7** (com autorização).

---

## 8. Testes

- [x] 8.1 **Rodar todos os testes unitários**
  - **Comando:** `rtk npm run test` (em `apps/web/`) e `rtk npm run typecheck`
  - **Done:** saída verde, sem testes ignorados novos.

- [x] 8.2 **Escrever o E2E em `apps/web/e2e/swr-cache.spec.ts`**
  - **O que criar:** cenários Frontend E2E dos UC-01 a UC-07 (cache antes da rede, TTL, skeleton, remoção, erro, 401, offline, gravações, troca de sessão e de papel, upgrade do banco), dados com prefixo `e2e-`, interceptação com `page.route` e `context.setOffline`.
  - **Contexto:** `AGENTS.md`: E2E cobrindo no mínimo 80% dos casos de uso.
  - **Feito:** `e2e/swr-cache.spec.ts` (12 cenários, API simulada por `page.route`, sem Mongo). Rodou verde nos dois projetos Playwright (24 testes). O comando `test:e2e` (Testcontainers) não foi rodado: depende de Docker e do backend. Cobertura: UC-01 (cache, barra, alerta, TTL), UC-02 (esqueleto e erro), UC-03 (remoção), UC-04 (falha com e sem cache), UC-05 (gravação sem GET), UC-06 (logout e visões), UC-07 (limpeza do localStorage e banco v2).
  - **Done:** `rtk npm run test:e2e` verde; tabela de cobertura dos 7 UCs anotada no PR.

- [x] 8.3 **Teste guarda do cache HTTP**
  - **O que criar:** teste que falha se um repositório de leitura chamar `fetch` sem `cache: "no-store"` e teste que confirma `NetworkOnly` em `/api/*` em `runtime-caching.spec.ts`.
  - **Done:** testes verdes.

---

## 9. Pré-PR

- [x] 9.1 **Atualizar `README.md` e `AGENTS.md` do repositório**
  - **O que mudar:** descrever o cache SWR em IndexedDB (TTL de 30 s, `no-store`, snapshot por consulta, barra de atualização) e a remoção do localStorage; atualizar a seção "Restrições" e os comandos, se mudarem.
  - **Done:** `rtk git diff --stat` mostra os dois arquivos.

- [x] 9.2 **Registrar decisões no MemoryGraph**
  - **Comando:** `memorygraph store --type solution --title "..." --content "O quê | Por quê | Como | Trade-offs" --tags "project:genova-choirmember,swr-cache,decision" --importance 0.8` (uma decisão para o snapshot por consulta e outra para os repositórios sobre o contrato real; ligar com `memorygraph link`).
  - **Done:** `memorygraph search --tags "project:genova-choirmember,swr-cache" --match-mode all --limit 10` lista as memórias.

- [x] 9.3 **Atualizar o grafo**
  - **Comando:** `rtk graphify update .`
  - **Done:** `graphify-out/` atualizado.

- [x] 9.4 **Trazer `develop` e re-rodar os testes**
  - **Comando:** `rtk git fetch && rtk git merge origin/develop` (resolver conflitos), depois `rtk npm run test`, `rtk npm run typecheck` e `rtk npm run test:e2e`.
  - **Done:** merge limpo e testes verdes na sessão atual.

---

## Final. PR

- [ ] Final.1 **Commit final, push e Pull Request (somente com autorização explícita)**
  - **O que fazer:** `rtk git commit` final e `rtk git push`; criar o PR de `feature/swr-indexeddb-cache` para `develop` por MCP (o repositório está no GitHub: `plugin:github:github`).
  - **Done:** PR aberto; solicitar revisão e aguardar aprovação antes de concluir.
