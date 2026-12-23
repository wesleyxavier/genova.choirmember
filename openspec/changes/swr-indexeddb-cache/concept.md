## Visão

**Problema:** as telas esperam a rede antes de mostrar listas, com skeleton bloqueante. O cache só entra quando `navigator.onLine` é `false`, e fica em localStorage (`choirmember_v3_cache_*`). O IndexedDB e os repositórios `Http*` quase não são usados pelas telas (só `ThemeOrganizerSection` consome `di/container`). O coralista espera a lista mesmo quando já abriu a tela antes.

**Solução:** leitura stale-while-revalidate.

1. A tela lê o IndexedDB e mostra o conteúdo na hora.
2. Se o cache tem mais de 30 s, o app revalida na rede em segundo plano, via use cases e repositórios (`Http*` + `IndexedDb*`), com `cache: "no-store"`.
3. Uma barra fina verde (`#2F7D5B`) aparece no topo, abaixo do `AppHeader`, enquanto atualiza.
4. O skeleton só aparece quando não há cache.
5. Nada bloqueia a interação.

Cobre todas as telas que usam `fetch*`: Home, Repertório, Biblioteca, Apresentações, Detalhe de apresentação, Detalhe de música, Lixeira, Avisos, Gerenciar, Configurações, Nova música e ProfileMenu.

**Usuários-alvo:** coralistas (consulta no celular, muitas vezes com rede ruim) e regente (gerencia repertório).

**Camadas de cache (verificado no código):**

- Service worker (Serwist): `/api/*` em GET usa `NetworkOnly`. Não guarda dados da API.
- Cache HTTP do navegador: `fetchJsonWithOfflineFallback` usa `cache: "no-store"`, mas os repositórios `Http*` chamam `fetch` sem modo de cache. O código da API não define `Cache-Control` nem `ETag`. Os headers das respostas reais (Vercel) não foram verificados.
- localStorage: cache atual do `api-client.ts`, a ser removido.

Premissa a aprovar no `design.md`: o IndexedDB é a única camada de cache de dados.

## Mapa Funcional

```mermaid
mindmap
  root((Cache SWR IndexedDB))
    Camada de dados
      Repositórios Http + IndexedDb
        Choir
        Presentations
        Songs
        Notices
        Lixeira
      Use cases de leitura
        LoadHome
        ListRepertoire
        Biblioteca
        Apresentações e detalhe
        Detalhe da música
        Lixeira
        Avisos
        Gerenciar e Configurações
      Política de cache
        Ler IndexedDB primeiro
        Revalidar se cache maior que 30 s
        Revalidar com cache no-store
        Substituir snapshot e remover itens apagados
        Tratar 401 com modal de PIN
        Gravar o dado local após gravação
    Armazenamento local
      Stores IndexedDB
        Timestamp por snapshot
        Store de notices
        Store de lixeira
      Migração
        Remover choirmember_v3_cache_ do localStorage
    Interface
      Indicador de atualização
        Barra fina no topo abaixo do AppHeader
        Verde 2F7D5B
        Textos i18n pt-BR en-US es-ES
      Estados da lista
        Skeleton só sem cache
        Conteúdo do cache imediato
        Erro só se não há cache
    Telas migradas
      Home
      Repertório
      Biblioteca
      Apresentações
      Detalhe de apresentação
      Detalhe de música
      Lixeira
      Avisos
      Gerenciar
      Configurações
      Nova música
      ProfileMenu
    Fora do cache de dados
      Service worker NetworkOnly em api
      Cache Storage dos arquivos de música
      URLs assinadas de download
```

## Jornadas de Usuário

### Coralista

```mermaid
flowchart TD
    A([Ator: Coralista]) --> B["Abre Biblioteca ou Repertório"]
    B --> C{"Há cache no IndexedDB?"}
    C -->|Sim| D["Mostra a lista do cache na hora"]
    C -->|Não| S["Mostra skeleton (a confirmar)"]
    D --> E{"Cache com mais de 30 s?"}
    E -->|Não| H["Abre a música"]
    E -->|Sim| F["Barra fina verde no topo e busca na rede com no-store"]
    S --> F
    F --> G["Rola, busca ou abre música sem bloqueio"]
    F --> R{"A rede responde?"}
    R -->|Sim| U["Grava o snapshot no IndexedDB e atualiza a lista"]
    R -->|Não| W["Mantém o cache e a barra some (aviso offline a confirmar)"]
    U --> V["Barra some"]
    G --> H
    V --> H
    W --> H
    H --> I(["Estuda ouvindo e lendo"])
```

Pontos a confirmar (viram perguntas abertas no `design.md`): skeleton no primeiro acesso, aviso de dados offline, troca da lista sozinha ou aviso de novidade.

### Regente

```mermaid
flowchart TD
    A([Ator: Regente]) --> B["Abre Biblioteca, Gerenciar ou Lixeira"]
    B --> C["Mostra a lista do cache na hora"]
    C --> D{"Cache com mais de 30 s?"}
    D -->|Sim| E["Barra fina verde no topo e busca na rede com no-store"]
    D -->|Não| F["Edita música ou apresentação e salva"]
    E --> F
    F --> G["Envia a gravação à API"]
    G --> H{"A API confirma?"}
    H -->|Sim| I["Grava no IndexedDB o dado que o regente já tem"]
    H -->|Não| J["Mantém o cache antigo e mostra erro (401 abre o modal de PIN: a confirmar)"]
    I --> K["A lista na tela mostra a mudança"]
    J --> F
    K --> L(["Confere e segue para a próxima tarefa"])
```

Decidido pelo usuário: o TTL é de 30 s. A mudança do regente chega ao coralista só na primeira revalidação depois que o cache passa de 30 s. Essa defasagem é consequência do TTL escolhido, não é ponto aberto.

Pontos a confirmar (viram perguntas abertas no `design.md`): tratamento de falha e 401. A atualização após salvar foi decidida pelo usuário: grava no cache o dado que o regente já tem.

## Arquitetura Macro

```mermaid
graph LR
    U([Coralista ou Regente]) --> UI["Telas React (pages e organisms)"]
    UI --> BAR["Barra de atualização (novo)"]
    UI --> UC["Use cases de leitura (migrados e novos)"]
    UC --> REPO["Repositórios Http (stale-while-revalidate, novo)"]
    REPO -->|1. lê primeiro| IDBR["Repositórios IndexedDb"]
    IDBR --> IDB[("IndexedDB choirmember_db: stores de dados e timestamp")]
    REPO -->|2. se cache maior que 30 s, no-store| AF["apiFetch"]
    AF --> SW["Service worker: NetworkOnly em api"]
    SW --> API["API Rust Axum na Vercel"]
    API --> PG[("PostgreSQL Supabase: catálogo")]
    API --> MG[("MongoDB: sessões")]
    REPO -->|3. grava snapshot| IDBR
    REPO -->|status de atualização| BAR
    UI -.->|arquivos de música, fora desta change| CS[("Cache Storage")]
    UI -.->|upload e download direto, fora desta change| BLOB["Vercel Blob privado"]
    LS[("localStorage choirmember_v3_cache_ (removido)")] -.-> REPO
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---|
| Ler IndexedDB primeiro e mostrar a lista na hora | Coralista, Regente | Alta | G |
| Revalidar na rede em segundo plano se o cache tem mais de 30 s | Coralista, Regente | Alta | M |
| Barra fina de atualização no topo (i18n pt-BR, en-US, es-ES) | Coralista, Regente | Alta | P |
| Skeleton só quando não há cache | Coralista, Regente | Alta | P |
| Migrar as telas de `api-client.ts` para use cases e repositórios | Coralista, Regente | Alta | G |
| Stores IndexedDB com timestamp, notices e lixeira (migração de versão do banco) | Coralista, Regente | Alta | M |
| Substituir snapshot e remover itens apagados no servidor | Coralista, Regente | Alta | M |
| Revalidar com `cache: "no-store"` (IndexedDB como única camada de dados) | Coralista, Regente | Alta | P |
| Gravar no cache o dado que o regente já tem, depois de gravar | Regente | Alta | M |
| Tratar 401 (modal de PIN) na revalidação | Coralista, Regente | Média | M |
| Remover o cache em localStorage (`choirmember_v3_cache_*`) | Coralista, Regente | Média | P |
| Testes Vitest e E2E (mínimo 80% dos casos de uso) | Equipe | Alta | M |

## Viabilidade

- [x] A solução resolve o problema declarado
- [x] Não duplica funcionalidade já existente no sistema (repositórios `Http*` e `IndexedDb*` existem, mas só falham para o cache; o service worker não guarda a API)
- [x] Stack tecnológica disponível ou definida (IndexedDB, React, Vitest, Playwright)
- [x] Escopo é delimitável (arquivos de música, Blob e service worker ficam fora)
- [ ] Estimativa de esforço é aceitável para o valor entregue (migra 12 telas; ainda sem estimativa)
- [ ] Headers reais da API no Vercel não alteram o cache HTTP (não verificado)
- [ ] Contrato dos use cases entrega cache e depois rede (callback ou AsyncGenerator; aberto no `design.md`)

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Cache HTTP do navegador devolve dado velho por baixo do IndexedDB e quebra o TTL de 30 s | Média | Alto | Revalidar com `cache: "no-store"`; teste que falha se o `fetch` omite o modo; verificar os headers reais da API |
| Item apagado no servidor continua aparecendo (cache por entidade só faz upsert) | Alta | Alto | Substituir o snapshot por consulta e remover o que o servidor não devolve; teste de remoção |
| Dado do cache da visão regente mostrado à visão coralista | Média | Alto | Chave do snapshot por visão; o cache não é apagado no logout (decisão do usuário); teste E2E de troca de papel e de logout |
| Migração de 12 telas quebra o comportamento atual (erro, 401, offline) | Média | Médio | Migrar por grupos de telas, com commit a cada grupo, e cobrir os estados de erro e 401 nos testes |
| Mudança do regente demora até 30 s para chegar ao coralista | Alta | Baixo | TTL de 30 s decidido pelo usuário; invalidar o cache local após gravação |
| Upgrade de `DB_VERSION` do IndexedDB falha em aparelhos com a versão 1 | Baixa | Alto | Migração incremental em `onupgradeneeded`; teste de upgrade da versão 1 para a nova |
| Os repositórios `Http*` atuais não seguem o contrato real da API: esperam array puro, usam `PUT` e parâmetros `?choirId=`, `?id=`, `?slug=`; a API devolve envelopes (`{ "songs": [...] }`, `{ "choir": ... }`) e registra `POST /api/songs`, `GET/PATCH/DELETE /api/songs/{id}` (verificado em `catalog_routes.rs` e nos `json!` dos handlers; handlers não lidos por inteiro) | Alta | Alto | Reescrever os repositórios `Http*` sobre o contrato real, com testes de contrato contra a API (Testcontainers ou fixtures das respostas reais); registrar no `design.md` |

## Fora de Escopo

- Cache de arquivos de música (Cache Storage, `SONG_FILES_CACHE`) e downloads offline.
- Upload e download direto no Vercel Blob e URLs assinadas.
- Mudanças no service worker (`/api/*` continua `NetworkOnly`).
- Mudanças na API Rust, em endpoints ou em `Cache-Control` do servidor.
- Sincronização em tempo real (push, polling periódico, WebSocket) entre aparelhos.
- Fila de gravações offline (gravações continuam exigindo rede).
- Novo cache para sessão, autenticação e perfil do coralista (`getChoristerProfile`).
