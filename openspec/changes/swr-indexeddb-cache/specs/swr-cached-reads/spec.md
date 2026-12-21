## ADDED Requirements

### Requirement: Leitura do IndexedDB primeiro
O app SHALL ler o IndexedDB antes de qualquer chamada de rede ao carregar as listas de coral, apresentações, músicas (incluindo lixeira) e avisos, e SHALL entregar o conteúdo do cache à tela sem esperar a rede.

#### Scenario: Tela abre com cache
- **WHEN** o coralista abre uma tela que lista músicas e o IndexedDB tem um snapshot dessa consulta
- **THEN** a lista do snapshot aparece sem esperar a resposta da rede

#### Scenario: Tela abre sem cache
- **WHEN** o coralista abre uma tela e o IndexedDB não tem snapshot dessa consulta
- **THEN** o app busca na rede e mostra o skeleton até a resposta chegar

### Requirement: Revalidação em segundo plano com TTL de 30 s
O app SHALL revalidar na rede, em segundo plano, apenas quando o snapshot tem mais de 30 segundos desde a última gravação bem-sucedida. Quando o snapshot tem 30 segundos ou menos, o app SHALL NOT chamar a rede.

#### Scenario: Cache velho dispara revalidação
- **WHEN** a tela abre e o snapshot foi gravado há mais de 30 s
- **THEN** o app mostra o cache e busca na rede em segundo plano

#### Scenario: Cache recente não dispara revalidação
- **WHEN** a tela abre e o snapshot foi gravado há 30 s ou menos
- **THEN** o app mostra o cache e não faz nenhuma chamada à API

#### Scenario: Resposta da rede atualiza a tela
- **WHEN** a revalidação termina com sucesso e os dados diferem do cache
- **THEN** o app grava o novo snapshot com novo timestamp e a tela mostra os dados novos

### Requirement: IndexedDB como única camada de cache de dados
A revalidação SHALL usar `cache: "no-store"` nas chamadas GET da API, para que o cache HTTP do navegador não devolva dado velho. O service worker SHALL continuar com `NetworkOnly` em `/api/*`.

#### Scenario: Revalidação ignora o cache HTTP
- **WHEN** um repositório `Http*` revalida uma lista
- **THEN** a chamada `fetch` usa `cache: "no-store"`

#### Scenario: Service worker não guarda a API
- **WHEN** uma chamada GET para `/api/*` passa pelo service worker
- **THEN** o service worker a envia à rede e não grava a resposta no Cache Storage

### Requirement: Snapshot substitui o cache anterior
O app SHALL guardar, por consulta, o conjunto completo devolvido pelo servidor e SHALL substituir o snapshot anterior a cada revalidação bem-sucedida. Um item que o servidor não devolve mais SHALL desaparecer do cache.

#### Scenario: Item apagado no servidor
- **WHEN** o cache tem as músicas A, B e C e a revalidação devolve só A e B
- **THEN** o IndexedDB passa a ter só A e B e a tela deixa de mostrar C

#### Scenario: Consultas diferentes não se misturam
- **WHEN** o app guarda a lista de músicas, a lista da lixeira e a lista de avisos
- **THEN** cada consulta tem o próprio snapshot e o próprio timestamp

### Requirement: Falha de rede mantém o cache
Quando a revalidação falha por erro de rede ou resposta de erro (exceto 401), o app SHALL manter o conteúdo do cache na tela. O app SHALL mostrar erro bloqueante apenas quando não há cache.

#### Scenario: Revalidação falha com cache
- **WHEN** a revalidação falha e a tela já mostra o cache
- **THEN** a tela continua com o cache e a barra de atualização some

#### Scenario: Falha sem cache
- **WHEN** a busca falha e não há snapshot
- **THEN** a tela mostra o estado de erro com o botão de tentar de novo

### Requirement: Sessão expirada na revalidação
Quando a revalidação recebe 401, o app SHALL abrir o modal de PIN com `expired: true`, como acontece hoje, e SHALL NOT sobrescrever o snapshot.

#### Scenario: 401 na revalidação
- **WHEN** a revalidação recebe 401
- **THEN** o app dispara `OPEN_PIN_MODAL_EVENT` com `expired: true` e mantém o snapshot anterior

### Requirement: Cache separado por visão
O app SHALL guardar os snapshots por visão (`conductor` ou `chorister`) e SHALL NOT mostrar a uma visão o snapshot gravado por outra. O app SHALL NOT apagar o cache ao encerrar a sessão nem quando a sessão expira.

#### Scenario: Troca de papel
- **WHEN** o regente encerra a sessão e um coralista abre o app no mesmo aparelho
- **THEN** o coralista não vê nenhum dado dos snapshots da visão regente

#### Scenario: Logout mantém o cache
- **WHEN** o regente encerra a sessão
- **THEN** os snapshots continuam no IndexedDB

### Requirement: Gravações refletem na lista
Depois de uma gravação confirmada pela API (salvar música, salvar apresentação, mover para a lixeira, restaurar, excluir), o app SHALL gravar no IndexedDB o dado que o regente já tem no navegador e refletir a mudança na lista da tela, sem exigir que o usuário reabra a tela. O app SHALL NOT buscar de novo da API para atualizar o cache nem usar o item devolvido pela API. Quando a API rejeita a gravação, o app SHALL manter o cache anterior.

#### Scenario: Salvar música confirmado
- **WHEN** o regente salva uma música e a API confirma
- **THEN** a lista na tela mostra a mudança, o IndexedDB reflete a mudança e nenhum `GET` sai depois da gravação

#### Scenario: Salvar música rejeitado
- **WHEN** a API rejeita a gravação
- **THEN** o cache continua com o dado anterior e a tela mostra o erro

### Requirement: Telas leem por use cases e repositórios
As telas SHALL ler coral, apresentações, músicas, lixeira e avisos por use cases que usam os repositórios `Http*` com cache `IndexedDb*`. As telas SHALL NOT chamar `fetchChoir`, `fetchPresentations`, `fetchSongs` nem `fetchNotices` diretamente.

#### Scenario: Tela de Biblioteca
- **WHEN** a Biblioteca carrega músicas e apresentações
- **THEN** ela chama um use case de leitura e não chama funções de `api-client.ts` para leitura

### Requirement: Remoção do cache em localStorage
O app SHALL deixar de gravar e de ler as chaves `choirmember_v3_cache_*` do localStorage.

#### Scenario: Sem escrita no localStorage
- **WHEN** uma lista é carregada com sucesso
- **THEN** nenhuma chave `choirmember_v3_cache_*` é gravada no localStorage

### Requirement: Upgrade do IndexedDB sem perda de dados
O app SHALL subir o `DB_VERSION` do IndexedDB para criar os stores de timestamp, avisos e lixeira, e SHALL preservar os dados dos stores existentes (`corais`, `apresentacoes`, `musicas`, `arquivos_blobs`) no upgrade da versão 1.

#### Scenario: Upgrade da versão 1
- **WHEN** um aparelho com o banco na versão 1 abre o app novo
- **THEN** os stores novos são criados e os dados existentes continuam legíveis
