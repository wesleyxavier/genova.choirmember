## UC-01: Abrir tela com cache

**Ator:** Coralista ou Regente
**Tipo:** `Frontend only`
**Pré-condição:** o IndexedDB tem um snapshot da consulta, gravado há mais de 30 s. A sessão é válida.

### Fluxo Principal
1. O usuário abre uma tela de lista, por exemplo a Biblioteca.
2. A tela chama o use case de leitura.
3. O use case lê o snapshot no IndexedDB e o entrega à tela.
4. A tela mostra a lista do cache. O skeleton não aparece.
5. O use case vê que o snapshot tem mais de 30 s e revalida na rede com `cache: "no-store"`. A barra fina aparece abaixo do `AppHeader`.
6. O usuário continua rolando, buscando ou abrindo uma música.
7. A API responde 200. O use case substitui o snapshot e grava o novo timestamp.
8. A tela mostra os dados novos, a barra some e um alerta de 3 s informa "Tela atualizada".

### Fluxos Alternativos
- **3a.** O snapshot tem 30 s ou menos → a tela mostra o cache, não há chamada à API e a barra não aparece.
- **7a.** A resposta é igual ao cache → o app grava só o novo timestamp e a lista não muda na tela.
- **7b.** A rede falha ou a API responde erro → UC-04.
- **7c.** A API responde 401 → UC-04.
- **8a.** O usuário saiu da tela antes da resposta → o snapshot é gravado e a tela nova não é afetada.
- **8b.** A resposta é igual ao cache → o alerta aparece mesmo assim (interpretação a confirmar na revisão).

### Cenários de Teste — Frontend Unit
> Vitest, jsdom e `fake-indexeddb`.
- **Given** o IndexedDB tem um snapshot de músicas gravado há 31 s
  **When** o repositório lê a lista de músicas
  **Then** ele devolve o snapshot antes de qualquer resposta da rede e chama `fetch` uma vez com `cache: "no-store"`
- **Given** o snapshot tem exatamente 30 s, e em outro caso 10 s
  **When** o repositório lê a lista
  **Then** ele devolve o snapshot e não chama `fetch`
- **Given** o snapshot tem 30,001 s
  **When** o repositório lê a lista
  **Then** ele chama `fetch` uma vez
- **Given** o snapshot tem as músicas A e B e a API devolve as mesmas A e B
  **When** a revalidação termina
  **Then** o repositório grava só o novo timestamp e não emite uma lista nova para a tela
- **Given** o snapshot tem A e B e a API devolve A, B e D
  **When** a revalidação termina
  **Then** o repositório grava o novo snapshot e emite a lista A, B e D
- **Given** há snapshot e a revalidação ainda não respondeu
  **When** o usuário digita na busca da Biblioteca
  **Then** a lista do cache filtra, o skeleton não aparece e a tela não está desabilitada
- **Given** o estado `revalidating` é `true`, e depois `false`
  **When** o componente da barra renderiza
  **Then** com `true` existe um elemento `role="progressbar"` com nome acessível no idioma ativo (pt-BR, en-US, es-ES); com `false` ele não existe
- **Given** a revalidação está pendente e a tela é desmontada
  **When** a resposta chega
  **Then** o snapshot é gravado e nenhum estado é atualizado no componente desmontado

- **Given** a tela mostra o cache e a revalidação termina com sucesso
  **When** a lista é atualizada
  **Then** o alerta `role="status"` com "Tela atualizada" aparece e some depois de 3 s; com a revalidação falha, o alerta não aparece

### Cenários de Teste — Frontend E2E
> Playwright, API existente, dados com prefixo `e2e-`.
- **Given** o regente abriu a Biblioteca antes, o timestamp do snapshot foi envelhecido para mais de 30 s direto no IndexedDB, e `GET /api/songs` está atrasado 2 s
  **When** o regente recarrega a Biblioteca
  **Then** a lista do cache aparece antes da resposta, a barra está visível, o skeleton não aparece e a barra some depois da resposta
- **Given** a barra está visível
  **When** o usuário digita na busca e abre uma música
  **Then** a busca filtra e a música abre sem esperar a rede
- **Given** o snapshot foi gravado há menos de 30 s
  **When** o usuário navega para a Biblioteca
  **Then** nenhuma chamada `GET /api/songs` sai e a barra não aparece
- **Given** o snapshot é velho e existe uma música nova criada pela API com o prefixo `e2e-`
  **When** a revalidação termina
  **Then** a lista mostra a música nova e a barra some
- **Given** a Biblioteca está aberta com cache
  **When** a barra aparece e depois some
  **Then** a posição do primeiro card não muda
- **Given** a Biblioteca mostra o cache e a resposta da rede chega
  **When** a lista é atualizada
  **Then** o alerta "Tela atualizada" aparece e some em cerca de 3 s

---

## UC-02: Abrir tela sem cache

**Ator:** Coralista ou Regente
**Tipo:** `Frontend only`
**Pré-condição:** o IndexedDB não tem snapshot da consulta (primeiro acesso ou cache limpo). A sessão é válida e há rede.

### Fluxo Principal
1. O usuário abre uma tela de lista, por exemplo a Biblioteca.
2. A tela chama o use case de leitura.
3. O use case lê o IndexedDB e não acha snapshot dessa consulta.
4. A tela mostra o skeleton.
5. O use case busca na rede com `cache: "no-store"`.
6. A API responde 200. O use case grava o snapshot e o timestamp.
7. A tela troca o skeleton pela lista.

### Fluxos Alternativos
- **3a.** Existe snapshot de outra consulta (por exemplo `songs`, mas a tela pede a lixeira) → o app trata como sem cache e segue o fluxo principal.
- **6a.** A API responde 200 com lista vazia → o app grava o snapshot vazio e mostra o estado vazio da coleção. Na próxima abertura, o snapshot vazio conta como cache e o skeleton não aparece.
- **6b.** A rede falha ou a API responde erro (exceto 401) → a tela mostra o estado de erro com o botão de tentar de novo, e nenhum snapshot é gravado. O botão repete o fluxo desde o passo 4.
- **6c.** A API responde 401 → UC-04.
- **6d.** O usuário está sem rede e sem cache → mesmo resultado de 6b.

### Cenários de Teste — Frontend Unit
- **Given** o IndexedDB não tem snapshot de músicas
  **When** o repositório lê a lista
  **Then** ele chama `fetch` uma vez com `cache: "no-store"` e, na resposta 200, grava o snapshot com o timestamp atual
- **Given** a tela de Biblioteca com o use case sem snapshot e a rede pendente
  **When** a tela renderiza
  **Then** o skeleton (`data-testid="list-skeleton"`) aparece e a lista não aparece
- **Given** o skeleton está na tela
  **When** a resposta 200 chega com músicas
  **Then** a lista aparece e o skeleton desaparece
- **Given** o IndexedDB tem snapshot de `songs`, mas a tela pede `songs_trash`
  **When** o repositório lê a lixeira
  **Then** ele trata como sem cache e busca na rede
- **Given** não há snapshot e a API devolve `{ "songs": [] }`
  **When** a resposta chega
  **Then** o repositório grava um snapshot vazio e a tela mostra o estado vazio da coleção
- **Given** existe um snapshot vazio gravado há 5 s
  **When** a tela abre de novo
  **Then** o skeleton não aparece e não há chamada à API
- **Given** não há snapshot e o `fetch` rejeita, ou a API devolve 500
  **When** a busca termina
  **Then** a tela mostra o estado de erro (`data-testid="list-error-state"`) e nenhum snapshot é gravado
- **Given** a tela está no estado de erro
  **When** o usuário clica em tentar de novo e a API devolve 200
  **Then** o skeleton volta, a lista aparece e o snapshot é gravado

### Cenários de Teste — Frontend E2E
- **Given** o IndexedDB está limpo e `GET /api/songs` demora 2 s
  **When** o coralista abre a Biblioteca
  **Then** o skeleton aparece e, depois da resposta, a lista aparece e o skeleton some
- **Given** o primeiro acesso terminou
  **When** o coralista recarrega a Biblioteca
  **Then** a lista aparece na hora e o skeleton nunca aparece
- **Given** o IndexedDB está limpo e a API devolve nenhuma música
  **When** o coralista abre a Biblioteca
  **Then** o estado vazio da coleção aparece
- **Given** o IndexedDB está limpo e `GET /api/songs` falha com 500 (`page.route`)
  **When** o coralista abre a Biblioteca e depois clica em tentar de novo, com a API já respondendo 200
  **Then** o estado de erro aparece primeiro e a lista aparece depois

---

## UC-03: Revalidar e substituir o snapshot

**Ator:** Coralista ou Regente
**Tipo:** `Frontend only`
**Pré-condição:** o IndexedDB tem um snapshot de `songs` com as músicas A, B e C, gravado há mais de 30 s. No servidor, C foi apagada e D foi criada.

### Fluxo Principal
1. A revalidação recebe 200 com A, B e D.
2. O use case abre uma transação de escrita no IndexedDB para essa consulta.
3. Na mesma transação, ele remove C, grava A, B e D e atualiza o timestamp.
4. O use case emite a lista nova.
5. A tela mostra A, B e D.

### Fluxos Alternativos
- **3a.** A gravação no IndexedDB falha (quota cheia ou banco indisponível) → a tela mostra a resposta da rede mesmo assim. O cache antigo fica como está e não há erro bloqueante.
- **3b.** O JSON da resposta é inválido ou tem formato inesperado → o app trata como falha de revalidação (UC-04) e não altera o snapshot.
- **3c.** A tela pede `songs`, `songs_trash` e `notices` → cada consulta tem o próprio snapshot e o próprio timestamp. Atualizar um não muda os outros.
- **3d.** A transação falha no meio → o snapshot anterior continua inteiro, sem estado parcial.
- **1a.** Duas telas montam a mesma consulta ao mesmo tempo → só uma chamada fica em andamento, e as duas telas recebem a mesma resposta (deduplicação proposta; ver `design.md`).
- **5a.** O usuário está no detalhe de C e C sumiu do servidor → a tela mostra o estado de não encontrado.

### Cenários de Teste — Frontend Unit
- **Given** o snapshot de `songs` tem A, B e C e a API devolve A, B e D
  **When** a revalidação termina
  **Then** o IndexedDB tem A, B e D, o timestamp é novo e a lista emitida é A, B e D
- **Given** o snapshot tem A, B e C e a gravação falha no meio da transação (erro simulado ao gravar D)
  **When** a revalidação tenta substituir o snapshot
  **Then** o IndexedDB continua com A, B e C e com o timestamp antigo
- **Given** o IndexedDB rejeita a escrita (quota cheia)
  **When** a API devolve A, B e D
  **Then** a lista emitida é A, B e D, o cache antigo permanece e nenhum erro bloqueante aparece
- **Given** a API responde 200 com corpo que não é uma lista de músicas
  **When** a revalidação processa a resposta
  **Then** o snapshot não muda e o fluxo segue como falha de revalidação
- **Given** existem snapshots de `songs`, `songs_trash` e `notices` com timestamps diferentes
  **When** só `songs` é revalidada
  **Then** `songs_trash` e `notices` mantêm dados e timestamp
- **Given** a música X está em `songs_trash` e não está em `songs`
  **When** `songs` é substituída
  **Then** X continua em `songs_trash`
- **Given** duas telas pedem `songs` no mesmo instante, com snapshot velho
  **When** o repositório trata os dois pedidos
  **Then** `fetch` é chamado uma vez e as duas recebem a mesma lista
- **Given** a tela de detalhe de C está aberta e a revalidação devolve A, B e D
  **When** a lista é substituída
  **Then** a tela mostra o estado de não encontrado

### Cenários de Teste — Frontend E2E
- **Given** o snapshot da Biblioteca tem a música `e2e-C`, envelhecido para mais de 30 s, e a música foi apagada pela API
  **When** o regente recarrega a Biblioteca e a revalidação termina
  **Then** `e2e-C` aparece primeiro, vinda do cache, e some depois da resposta
- **Given** o snapshot tem `e2e-A` e `e2e-B`, e a API tem `e2e-A`, `e2e-B` e `e2e-D`
  **When** a revalidação termina
  **Then** a lista mostra A, B e D
- **Given** o regente abriu a Biblioteca e a Lixeira
  **When** a Biblioteca é revalidada com uma música nova
  **Then** a Lixeira mostra os mesmos itens de antes, e sua revalidação segue o próprio timestamp
- **Given** o coralista abre o detalhe de `e2e-C` pelo cache e a música foi apagada no servidor
  **When** a revalidação termina
  **Then** a tela mostra o estado de não encontrado

---

## UC-04: Falha de rede ou 401 na revalidação

**Ator:** Coralista ou Regente
**Tipo:** `Frontend only`
**Pré-condição:** o IndexedDB tem um snapshot da consulta gravado há mais de 30 s, e a tela já mostra esse cache.

### Fluxo Principal
1. O use case inicia a revalidação e a barra fina aparece.
2. A chamada falha: o `fetch` rejeita (sem rede) ou a API devolve erro (por exemplo 500).
3. O use case mantém o snapshot como está e não renova o timestamp.
4. A barra some.
5. A tela continua com o cache, sem erro bloqueante.

### Fluxos Alternativos
- **2a. 401 com cache:** o app dispara `OPEN_PIN_MODAL_EVENT` com `expired: true`, como hoje. O snapshot não é alterado. A barra some e a tela segue com o cache atrás do modal.
- **2b. Falha sem cache:** a tela mostra o estado de erro com o botão de tentar de novo (UC-02, fluxo 6b).
- **2c. 401 sem cache:** o app abre o modal de PIN e a tela mostra o estado de erro com o botão de tentar de novo.
- **3a. Próxima abertura da tela:** como a falha não renovou o timestamp, a tela revalida de novo na próxima vez que abrir.

### Cenários de Teste — Frontend Unit
- **Given** há snapshot de 60 s e o `fetch` rejeita
  **When** o repositório revalida
  **Then** o snapshot e o timestamp continuam iguais e a tela segue com o cache, sem estado de erro
- **Given** há snapshot de 60 s e a API devolve 500
  **When** o repositório revalida
  **Then** o snapshot e o timestamp continuam iguais e nenhum erro bloqueante é emitido
- **Given** há snapshot de 60 s e a API devolve 401
  **When** o repositório revalida
  **Then** o app dispara `OPEN_PIN_MODAL_EVENT` com `detail.expired = true`, o snapshot não muda e a tela segue com o cache
- **Given** a revalidação está em andamento e a barra está visível
  **When** a chamada falha (rede, 500 ou 401)
  **Then** o estado `revalidating` volta a `false` e a barra desaparece
- **Given** não há snapshot e o `fetch` rejeita
  **When** o repositório lê a lista
  **Then** a tela recebe erro e mostra o estado de erro com o botão de tentar de novo
- **Given** não há snapshot e a API devolve 401
  **When** o repositório lê a lista
  **Then** o app dispara `OPEN_PIN_MODAL_EVENT` e a tela mostra o estado de erro com o botão de tentar de novo
- **Given** a revalidação falhou e o snapshot ainda tem 60 s
  **When** o repositório lê a mesma consulta de novo
  **Then** ele revalida de novo, porque o timestamp não foi renovado
- **Given** `navigator.onLine` é `false` e há snapshot de 60 s
  **When** o repositório lê a lista
  **Then** ele tenta o `fetch` mesmo assim e, ao falhar, mantém o cache

### Cenários de Teste — Frontend E2E
- **Given** o regente abriu a Biblioteca antes, o snapshot foi envelhecido para mais de 30 s e a rede está offline (`context.setOffline(true)`)
  **When** o regente recarrega a Biblioteca
  **Then** a lista do cache aparece, a barra some depois da falha e não há tela de erro
- **Given** o snapshot é velho e `GET /api/songs` devolve 500 (`page.route`)
  **When** a Biblioteca abre
  **Then** a lista do cache continua na tela e a barra some
- **Given** o snapshot é velho e `GET /api/songs` devolve 401
  **When** a Biblioteca abre
  **Then** o modal de PIN abre, a lista do cache continua atrás dele e a barra some
- **Given** o IndexedDB está limpo e a rede está offline
  **When** o coralista abre a Biblioteca
  **Then** o estado de erro com o botão de tentar de novo aparece
- **Given** a tela mostra o estado de erro
  **When** a rede volta e o usuário clica em tentar de novo
  **Then** a lista aparece

---

## UC-05: Gravar e refletir na lista

**Ator:** Regente
**Tipo:** `Frontend only`
**Pré-condição:** o regente está autenticado, a tela mostra a lista do cache e o IndexedDB tem snapshot das consultas afetadas.

### Fluxo Principal
1. O regente edita uma música e clica em salvar.
2. O use case de gravação chama a API (`POST /api/songs` para salvar).
3. A API confirma com sucesso (`201` criada ou `200` existente).
4. O app grava no IndexedDB, nos snapshots afetados, o dado que o regente já tem no navegador. Não há `GET` depois do `POST` e o item devolvido pela API não é usado.
5. A lista na tela mostra a mudança sem reabrir a tela.

### Fluxos Alternativos
- **3a. A API rejeita (4xx ou 5xx):** o cache anterior continua e a tela mostra o erro. Os dados digitados no formulário são mantidos para tentar de novo.
- **3b. 401:** o app abre o modal de PIN, mantém o cache anterior e os dados do formulário.
- **3c. Sem rede:** a gravação falha e a tela mostra o erro. Não há fila offline (fora de escopo).
- **4a. Mover para a lixeira (`DELETE /api/songs/{id}`) e restaurar (`PATCH /api/songs/{id}` com `{"action":"restore"}`):** a mudança afeta dois snapshots (`songs` e `songs_trash`), e as duas listas mostram o resultado.
- **4b. Salvar apresentação (`POST /api/presentations`) ou vincular músicas a ela:** a mudança afeta o snapshot de apresentações. Os snapshots de músicas afetados dependem do vínculo (ver `design.md`).
- **5a. Coralista em outro aparelho:** vê a mudança na primeira revalidação depois que o cache dele passa de 30 s (consequência do TTL de 30 s decidido pelo usuário).

### Cenários de Teste — Frontend Unit
- **Given** o snapshot de `songs` tem A e B e a API confirma a gravação da música C
  **When** o use case de gravação salva C
  **Then** o IndexedDB reflete C, a lista emitida inclui A, B e C e nenhum `GET` sai depois do `POST`
- **Given** o snapshot tem a música A com título "Antigo" e a API confirma a gravação com título "Novo"
  **When** o use case salva A
  **Then** o IndexedDB e a lista emitida mostram "Novo"
- **Given** o snapshot tem A e B e a API devolve 500 ou 400
  **When** o use case tenta salvar C
  **Then** o snapshot continua A e B, o erro chega à tela e os dados do formulário são mantidos
- **Given** a API devolve 401
  **When** o use case tenta salvar
  **Then** o app dispara `OPEN_PIN_MODAL_EVENT` com `expired: true`, o snapshot não muda e os dados do formulário são mantidos
- **Given** o `fetch` rejeita
  **When** o use case tenta salvar
  **Then** o erro chega à tela, o snapshot não muda e nada é enfileirado
- **Given** A está em `songs` e `songs_trash` está vazia, e a API confirma `DELETE /api/songs/{id}`
  **When** o use case move A para a lixeira
  **Then** `songs` não tem A e `songs_trash` tem A
- **Given** A está em `songs_trash` e a API confirma `PATCH /api/songs/{id}` com `restore`
  **When** o use case restaura A
  **Then** `songs_trash` não tem A e `songs` tem A
- **Given** existem snapshots de `songs`, `presentations` e `notices`
  **When** uma música é salva
  **Then** `notices` mantém dados e timestamp
- **Given** o snapshot de `songs` tem 60 s
  **When** uma gravação é confirmada
  **Then** nenhum `GET` sai depois da gravação; o `savedAt` segue a decisão Q22 do `design.md`

### Cenários de Teste — Frontend E2E
- **Given** o regente está na Biblioteca com cache
  **When** ele cria a música `e2e-nova` e salva
  **Then** a Biblioteca mostra `e2e-nova` sem recarregar a página e nenhuma chamada `GET /api/songs` sai depois do `POST`
- **Given** a música `e2e-A` está na lista
  **When** o regente muda o título e salva
  **Then** a lista mostra o título novo
- **Given** a música `e2e-A` está na Biblioteca
  **When** o regente move para a lixeira
  **Then** `e2e-A` some da Biblioteca e aparece na Lixeira
- **Given** `e2e-A` está na Lixeira
  **When** o regente restaura
  **Then** `e2e-A` some da Lixeira e volta para a Biblioteca
- **Given** `POST /api/songs` devolve 500 (`page.route`)
  **When** o regente salva uma música
  **Then** o erro aparece, a lista continua igual e o formulário mantém o que foi digitado
- **Given** `POST /api/songs` devolve 401
  **When** o regente salva
  **Then** o modal de PIN abre e o formulário mantém o que foi digitado
- **Given** o regente salvou `e2e-nova` e um segundo contexto de navegador (coralista) abriu a Biblioteca há menos de 30 s
  **When** o coralista reabre a Biblioteca dentro dos 30 s
  **Then** ele vê a lista do cache sem `e2e-nova` e nenhuma chamada à API sai
- **Given** o cache do coralista passou de 30 s
  **When** ele reabre a Biblioteca
  **Then** a revalidação busca na rede e `e2e-nova` aparece

---

## UC-06: Trocar de sessão ou papel com cache separado por visão

**Ator:** Regente, e o coralista que usa o mesmo aparelho depois
**Tipo:** `Frontend only`
**Pré-condição:** o regente está autenticado e o IndexedDB tem snapshots gravados na sessão dele.

### Fluxo Principal (logout)
1. O regente encerra a sessão (menu do perfil ou confirmação no overlay de bloqueio).
2. O app chama `clearClientSession()` e `POST /api/auth/logout`.
3. O app não apaga o cache: os snapshots ficam no IndexedDB.
4. O app redireciona para `/entrar`.
5. Um coralista entra no mesmo aparelho. Ele lê só os snapshots da visão coralista; os snapshots da visão regente não são usados.

### Fluxos Alternativos
- **1a. Sessão expira:** o worker de sessão responde `sessionExpired`, o app limpa só a sessão do cliente e redireciona para `/entrar?expired=1`, sem apagar o cache.
- **1b. Troca de modo (regente para coralista, mesma sessão, `POST /api/auth/mode`):** os snapshots do modo anterior não aparecem no modo novo. A API devolve dados diferentes por visão: o regente recebe todas as músicas, e o coralista só as legíveis com arquivos ativos.
- **2a. O logout falha na rede:** o cache não muda.
- **1c. 401 numa revalidação (modal de PIN):** não é logout e não apaga o cache.

### Cenários de Teste — Frontend Unit
- **Given** o IndexedDB tem snapshots de `songs`, `presentations`, `notices` e `songs_trash`
  **When** o logout é executado
  **Then** todos os snapshots e timestamps continuam no IndexedDB, sem alteração
- **Given** o worker de sessão responde `sessionExpired`
  **When** `SessionLifecycle` trata a resposta
  **Then** os snapshots continuam e o app navega para `/entrar?expired=1`
- **Given** `POST /api/auth/logout` rejeita (sem rede)
  **When** o logout é executado
  **Then** os snapshots não mudam
- **Given** há snapshot de `songs` gravado na visão regente
  **When** o modo muda para coralista e a tela lê `songs`
  **Then** o app não usa o snapshot da visão regente e trata como sem cache da visão coralista
- **Given** há snapshots das duas visões
  **When** só a visão coralista é revalidada
  **Then** o snapshot da visão regente mantém dados e timestamp
- **Given** a API devolve 401 numa revalidação
  **When** o modal de PIN abre
  **Then** nenhum snapshot é removido

### Cenários de Teste — Frontend E2E
- **Given** o regente abriu a Biblioteca (com músicas em rascunho) e encerra a sessão
  **When** um coralista entra no mesmo aparelho e abre a Biblioteca
  **Then** o coralista vê só as músicas da visão coralista (legíveis), sem nenhum rascunho do regente
- **Given** a sessão do regente expirou
  **When** o app volta para `/entrar?expired=1`
  **Then** o IndexedDB mantém os snapshots de dados
- **Given** o regente (conta de regente) alterna para o modo coralista
  **When** ele abre a Biblioteca
  **Then** a lista não mostra rascunhos nem itens da lixeira vindos do cache da visão regente
- **Given** o regente alterna de volta para o modo regente
  **When** ele abre a Biblioteca
  **Then** a lista do cache da visão regente aparece na hora, se não passou de 30 s ou for revalidada em segundo plano

---

## UC-07: Upgrade do IndexedDB e remoção do cache em localStorage

**Ator:** Coralista ou Regente com o app anterior já instalado
**Tipo:** `Frontend only`
**Pré-condição:** o aparelho tem o banco `choirmember_db_v1` na versão 1 e chaves `choirmember_v3_cache_*` no localStorage.

### Fluxo Principal
1. O usuário abre o app depois da atualização.
2. `openChoirDb` abre o banco com o `DB_VERSION` novo.
3. `onupgradeneeded` cria os stores novos (snapshots com timestamp, avisos e lixeira) e preserva os stores existentes (`corais`, `apresentacoes`, `musicas`, `arquivos_blobs`).
4. O app remove as chaves `choirmember_v3_cache_*` do localStorage.
5. A primeira tela de lista abre sem snapshot e segue o UC-02.

### Fluxos Alternativos
- **2a.** Outra aba mantém o banco aberto na versão 1 e bloqueia o upgrade → o app segue sem cache e lê direto da rede, sem erro bloqueante.
- **2b.** O IndexedDB está indisponível (por exemplo navegação privada que o bloqueia) → o app lê direto da rede, sem cache e sem erro bloqueante.
- **4a.** O localStorage está indisponível → o app ignora a remoção.
- **3a.** O upgrade falha no meio → a transação é revertida e o banco continua na versão 1 com os dados intactos.

### Cenários de Teste — Frontend Unit
- **Given** um banco na versão 1 com dados em `corais`, `apresentacoes`, `musicas` e `arquivos_blobs`
  **When** `openChoirDb` abre com o `DB_VERSION` novo
  **Then** os stores novos existem e os dados dos stores antigos continuam legíveis
- **Given** um banco novo (sem versão anterior)
  **When** `openChoirDb` abre
  **Then** todos os stores (antigos e novos) são criados
- **Given** o localStorage tem `choirmember_v3_cache_songs` e uma chave sem esse prefixo
  **When** a limpeza de migração roda
  **Then** só as chaves com o prefixo `choirmember_v3_cache_` são removidas
- **Given** uma lista é carregada com sucesso
  **When** o repositório grava o snapshot
  **Then** nenhuma chave `choirmember_v3_cache_*` é escrita no localStorage
- **Given** `window.indexedDB` não existe
  **When** o repositório lê a lista
  **Then** ele busca direto na rede e não lança erro bloqueante
- **Given** o localStorage lança erro ao remover
  **When** a limpeza de migração roda
  **Then** o app segue sem erro

### Cenários de Teste — Frontend E2E
- **Given** um aparelho com banco na versão 1 e chaves antigas de localStorage (semeadas pelo teste)
  **When** o usuário abre o app novo
  **Then** a lista carrega (UC-02), o banco tem a versão nova e as chaves `choirmember_v3_cache_*` não existem mais
- **Given** o app foi aberto uma vez depois da atualização
  **When** o usuário recarrega
  **Then** a lista aparece na hora, vinda do IndexedDB
