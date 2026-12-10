## UC-01: Tela Inicial (`Início`) e Navegação por `NEXT_PUBLIC_USER_ROLE`

**Ator:** Regente / Coralista
**Tipo:** `Frontend only`
**Pré-condição:** `IndexedDB` inicializado (seed inicial na primeira abertura se vazio).

### Fluxo Principal
1. Usuário acessa `/`.
2. Sistema lê `NEXT_PUBLIC_USER_ROLE` (padrão `regente`) e carrega dados do `IndexedDB` sem login, código ou escolha de naipe.
3. Em modo `regente`: exibe cabeçalho `Painel do Regente / Bem-vindo, Maestro!`, menu (`Início`, `Repertório`, `Treinar` [desabilitado], `Desafios` [desabilitado], `Gerenciar`), coluna `Seu coral` (`Copiar link`, métricas locais, `Precisa de atenção`, atalhos com `Convidar membros` e `Estatísticas` desabilitados) e coluna `Seu ensaio` (`Continue de onde parou` + atalhos desabilitados).
4. Em modo `coralista`: exibe cabeçalho `Olá, Coralista!`, menu (`Início`, `Repertório`, `Treinar` [desabilitado], `Desafios` [desabilitado], `Perfil` [desabilitado]), `Continue de onde parou`, `Recado do regente`, `Novidades` (`Novo`/`Atualizado`) e atalhos.

### Fluxos Alternativos
- **3a.** Usuário clica em item de `Precisa de atenção` -> navega para `/gerenciar` com a música aberta para edição.
- **3b.** Usuário clica em `Copiar link` -> copia URL do app e exibe toast de confirmação.
- **3c.** Usuário clica em item desabilitado (`Treinar`, `Desafios`, `Estatísticas`, `Convidar membros`, `Perfil`, `Estudar`) -> permanece na tela atual sem navegar.

### Cenários de Teste — Frontend Unit
- **Given** `NEXT_PUBLIC_USER_ROLE=coralista`
  **When** componente `TelaInicial` é renderizado
  **Then** oculta coluna `Seu coral` e aba `Gerenciar`, exibindo `Recado do regente` e `Novidades`.
- **Given** lista de músicas com itens sem PDF e sem áudio
  **When** helper de diagnóstico calcula `Precisa de atenção`
  **Then** retorna apenas músicas pendentes com rótulos corretos (`Sem PDF`, `Sem áudio`, `Em edição`).

### Cenários de Teste — Frontend E2E
- **Given** usuário acessa `/` em modo `regente` (desktop e mobile)
  **When** página carrega
  **Then** exibe layout fiel ao design de referência (`Bem-vindo, Maestro!`, `Seu coral`, `Continue de onde parou`, menu completo com futuros desabilitados) e salva screenshot para comparação visual.
- **Given** usuário acessa `/` em modo `coralista` (desktop e mobile)
  **When** página carrega
  **Then** exibe `Olá, Coralista!`, `Recado do regente`, `Novidades`, oculta `Gerenciar` e salva screenshot para comparação visual.

---

## UC-02: Repertório / Apresentações (`atual` vs `passado`) e Busca sem Acento

**Ator:** Coralista / Regente
**Tipo:** `Frontend only`
**Pré-condição:** Usuário acessa `/repertorio` com apresentações e músicas salvas no `IndexedDB`.

### Fluxo Principal
1. Sistema exibe barra de busca (`Buscar música...` no desktop; lupa no mobile) e abas de **Apresentações** separadas entre `atual` e `passado`.
2. Na apresentação `atual`: exibe músicas publicadas em grid (2 colunas no desktop, 1 no mobile) com faixas disponíveis (`Completa`, `Sem vocais`, `Soprano`, `Contralto`, `Tenor`, `Baixo`) e selos `Novo` / `Atualizado`, sincronizando em lote para cache offline.
3. Nas apresentações `passado`: exibe link opcional do **Google Drive** da apresentação e lista músicas sem disparar cache automático em lote.
4. Usuário digita termo na busca -> filtra instantaneamente por título ignorando acentos e maiúsculas em todas as apresentações.

### Fluxos Alternativos
- **4a.** Nenhum resultado encontrado -> exibe `"Nenhuma música encontrada"` com botão `Limpar busca`.
- **2a.** Apresentação sem músicas publicadas -> exibe estado vazio informativo.

### Cenários de Teste — Frontend Unit
- **Given** músicas com acentos (`Canção da Alvorada`)
  **When** busca recebe `cancao`
  **Then** retorna `Canção da Alvorada` ignorando acento e caixa.
- **Given** apresentação com status `passado` e `driveUrl`
  **When** aba dessa apresentação é renderizada
  **Then** exibe link do Google Drive sem iniciar sincronização em lote.

### Cenários de Teste — Frontend E2E
- **Given** usuário acessa `/repertorio` (desktop e mobile)
  **When** busca `cancao`, limpa busca e alterna entre apresentações `atual` e `passado`
  **Then** lista filtra/restaura corretamente, link do Drive aparece em `passado` e captura screenshot fiel ao design de referência.

---

## UC-03: Gerenciar Repertório (Apresentações, Músicas no `IndexedDB` e Exclusão Permanente)

**Ator:** Regente (`NEXT_PUBLIC_USER_ROLE=regente`)
**Tipo:** `Frontend only`
**Pré-condição:** Usuário em modo `regente` acessa `/gerenciar`.

### Fluxo Principal
1. Sistema exibe coluna esquerda com acordeão de Apresentações (`atual` e `passado`), badges de situação (`Pronta`, `Sem PDF`, `Sem áudio`, `Em edição`), `+ Nova música` e `+ Nova apresentação`.
2. Usuário seleciona música ou clica `+ Nova música` -> formulário exibe `Título *`, `Apresentação *`, `Observação (opcional)`, `PDF` (`Visualizar`, `Substituir`, `⬇`) e faixas de áudio (`Completa`, `Sem vocais`, `Soprano`, `Contralto`, `Tenor`, `Baixo` com `▶`, `Substituir`, `⬇`).
3. Usuário sobe/substitui PDF (<= 10 MB) e/ou áudios -> binários são gravados no `IndexedDB` via `IArquivoStorage`.
4. Usuário clica em `Salvar alterações` -> dados atualizam no `IndexedDB`, refletindo imediatamente em `/repertorio` e em `Precisa de atenção` no `Início`.

### Fluxos Alternativos
- **2a.** Usuário clica em `Excluir` -> confirma remoção -> música e seus binários são removidos permanentemente do `IndexedDB` (sem Lixeira).
- **1a.** Usuário cria/edita apresentação via `+ Nova apresentação` -> define nome, status (`atual` / `passado`) e link opcional do Google Drive.
- **3a.** PDF acima de 10 MB -> bloqueia upload com mensagem de erro.

### Cenários de Teste — Frontend Unit
- **Given** música com PDF e áudio no `IndexedDB`
  **When** `excluirMusica` é executado
  **Then** remove registro e blobs vinculados do `IndexedDB` permanentemente.
- **Given** arquivo PDF > 10 MB
  **When** validação de upload é executada
  **Then** recusa o arquivo com mensagem de limite excedido.

### Cenários de Teste — Frontend E2E
- **Given** usuário em `/gerenciar` (desktop e mobile)
  **When** cria apresentação, cadastra/edita música com arquivo, testa exclusão permanente de música e verifica `/repertorio`
  **Then** CRUD persiste no `IndexedDB` após reload, exclusão remove definitivamente e captura screenshots fiéis ao design de referência.
