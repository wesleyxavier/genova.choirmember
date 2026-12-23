## Why

As telas esperam a rede antes de mostrar listas, com skeleton bloqueante. O cache só entra quando `navigator.onLine` é `false`, e fica em localStorage. O IndexedDB e os repositórios `Http*` existem, mas as telas quase não os usam. O coralista espera a lista toda vez que abre uma tela, mesmo com rede ruim no celular.

## What Changes

- Ler primeiro do IndexedDB e mostrar a lista na hora (stale-while-revalidate) em todas as telas que hoje usam `fetchChoir`, `fetchPresentations`, `fetchSongs` e `fetchNotices`.
- Revalidar na rede em segundo plano só quando o cache tem mais de 30 s, com `cache: "no-store"`. O IndexedDB passa a ser a única camada de cache de dados.
- Mostrar uma barra fina verde (`#2F7D5B`) no topo, abaixo do `AppHeader`, enquanto atualiza. Mostrar skeleton só quando não há cache. Nunca bloquear a tela.
- Migrar as telas de `api-client.ts` para use cases e repositórios (`Http*` + `IndexedDb*`).
- Estender o IndexedDB (`DB_VERSION`) com timestamp por snapshot e stores para notices e lixeira.
- Substituir o snapshot a cada revalidação, para remover itens apagados no servidor.
- Depois de gravar (salvar música, salvar apresentação, lixeira), gravar no cache o dado que o regente já tem no navegador, sem buscar de novo da API.
- Não apagar o cache no logout nem na sessão expirada; isolar regente e coralista pela visão na chave do snapshot.
- Tratar 401 na revalidação com o modal de PIN, como hoje.
- Remover o cache em localStorage (`choirmember_v3_cache_*`).
- Mostrar um alerta de 3 s "Tela atualizada" quando a resposta da rede atualiza uma tela que mostrava o cache.
- Adicionar textos i18n (pt-BR, en-US, es-ES) para o indicador e para o alerta.
- **BREAKING (interno):** `fetchChoir`, `fetchPresentations`, `fetchSongs` e `fetchNotices` deixam de ser a porta de leitura das telas. As telas passam a chamar use cases.

## Capabilities

### New Capabilities

- `swr-cached-reads`: leitura IndexedDB primeiro, revalidação em segundo plano com TTL de 30 s e `no-store`, snapshot por consulta, remoção de itens apagados, gravação do dado local no cache depois de gravar, cache separado por visão (sem limpeza no logout), tratamento de 401 e remoção do cache em localStorage.
- `refresh-indicator`: barra fina de atualização no topo, skeleton só sem cache, conteúdo do cache imediato, erro só sem cache, alerta de 3 s "Tela atualizada" e textos i18n.

### Modified Capabilities

Nenhuma. Os specs atuais (`painel-do-regente`, `repertorio-e-estudo`, `manage-navigation-and-settings`) citam IndexedDB como armazenamento dos binários e do catálogo, o que a "Decisão vigente" de `AGENTS.md` já substituiu. Eles não definem comportamento de cache de leitura e ficam fora desta change.

## Impact

- **Frontend (`apps/web/src/`):**
  - `presentation/lib/api-client.ts` (`fetchJsonWithOfflineFallback`, `readCache` e `writeCache`).
  - `presentation/hooks/use-home-data.ts`.
  - Telas: `LibraryPage`, `PresentationsPage`, `PresentationDetailPage`, `SongDetailPage`, `TrashPage`, `NoticesPage`, `NewSongPage`, `ManageScreen`, `RepertoireScreen`, `SettingsScreen`, `HomeScreen` e `ProfileMenu`.
  - `application/use-cases/` (use cases novos para trash, notices e leitura com cache).
  - `infrastructure/db/` (`indexeddb-client.ts`, repositórios `Http*` e `IndexedDb*`, `DB_VERSION`).
  - `di/container.ts`.
  - Componente da barra de atualização e `i18n/`.
- **Sem mudança:** API Rust, endpoints, service worker (`/api/*` continua `NetworkOnly`), Cache Storage dos arquivos de música e Vercel Blob.
- **Testes:** Vitest (repositórios, use cases, upgrade do IndexedDB) e E2E com Playwright (mínimo 80% dos casos de uso).
- **Documentação:** `README.md`, `AGENTS.md` (repositório) e MemoryGraph.
- **Dependência aberta:** headers reais de `Cache-Control` das respostas da API no Vercel não foram verificados. O desenho evita depender deles com `no-store`.
