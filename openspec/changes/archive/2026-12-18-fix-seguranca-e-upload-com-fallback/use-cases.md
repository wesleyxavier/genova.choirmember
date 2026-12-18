# Use cases

Testes de backend: Vitest. Integração: Vitest contra o MongoDB do `docker-compose`. E2E: Playwright com Testcontainers (`mongo:7`).

## UC-01: Enviar arquivo para uma música

**Ator:** Regente (em modo regente)
**Tipo:** `Frontend + Backend`
**Pré-condição:** sessão de regente em modo regente e música existente

### Fluxo Principal
1. O regente escolhe um PDF ou o áudio de um naipe.
2. O navegador converte o áudio para Opus.
3. O BFF grava o arquivo no GridFS e o vincula à música.
4. A UI mostra o arquivo como salvo.

### Fluxos Alternativos
- **3a.** A gravação falha → a UI mostra erro; a música não muda.
- **3b.** O vínculo falha → o BFF apaga o arquivo recém-gravado; a UI mostra erro.

## UC-02: Importar pasta local

**Ator:** Regente (em modo regente)
**Tipo:** `Frontend + Backend`
**Pré-condição:** sessão de regente em modo regente

### Fluxo Principal
1. O regente escolhe uma pasta no computador.
2. O app mostra as músicas e os arquivos detectados.
3. O regente confirma.
4. O app envia cada arquivo e mostra o progresso real.

### Fluxos Alternativos
- **4a.** A música já existe → os arquivos somam aos atuais.
- **4b.** O naipe já existe na música → o novo fica ativo, o anterior fica inativo.
- **4c.** Um arquivo falha → os outros seguem; aparece "Tentar de novo".

## UC-03: Abrir, ouvir ou baixar arquivo

**Ator:** Regente ou Coralista (sessão autenticada)
**Tipo:** `Frontend + Backend`
**Pré-condição:** sessão válida e música com arquivo gravado

### Fluxo Principal
1. O usuário abre a música e clica no PDF, no play ou em baixar.
2. O BFF lê do GridFS em stream (com suporte a `Range` 206) e entrega o arquivo.

### Fluxos Alternativos
- **2a.** Sem sessão → 401.
- **2b.** Modo coralista pedindo arquivo de música inativa/indisponível ou versão substituída → 401/403.
- **2c.** Arquivo inexistente → 404.

## UC-04: Excluir música de vez

**Ator:** Regente (em modo regente)
**Tipo:** `Frontend + Backend`
**Pré-condição:** música na Lixeira

### Fluxo Principal
1. O regente confirma a exclusão definitiva.
2. O BFF apaga do GridFS os arquivos ativos e inativos.
3. O BFF remove a música.

### Fluxos Alternativos
- **2a.** Um arquivo não é apagado → a música continua na Lixeira; a UI mostra erro.

## UC-05: Login obrigatório (`/entrar`) e bloqueio por IP

**Ator:** Regente
**Tipo:** `Frontend + Backend`
**Pré-condição:** `REGENTE_EMAIL` e `REGENTE_PIN` configurados no servidor

### Fluxo Principal
1. O usuário sem sessão acessa qualquer rota e é levado para `/entrar`.
2. Informa e-mail e PIN corretos e envia (`POST /api/auth/login`).
3. O servidor cria sessão `iron-session` (`role: "conductor"`, `mode: "conductor"`) por 7 dias e redireciona para a rota pedida (ou `/`).

### Fluxos Alternativos
- **2a.** E-mail ou PIN incorretos → mensagem única "E-mail ou PIN incorretos. Restam N tentativas." (401).
- **2b.** 5 erros seguidos (por `Fly-Client-IP` ou chave fixa do servidor quando sem header do Fly; nunca `X-Forwarded-For`) → 429 com contagem regressiva de 1 minuto.
- **2c.** `REGENTE_EMAIL` ou `REGENTE_PIN` ausente → qualquer login é recusado e erro é logado no servidor.

## UC-06: Alternância de modo (Regente / Coralista) e proteção 403

**Ator:** Regente
**Tipo:** `Frontend + Backend`
**Pré-condição:** sessão autenticada como regente

### Fluxo Principal
1. Pelo menu do avatar, o regente alterna para o modo coralista (`POST /api/auth/mode`).
2. Na primeira troca neste aparelho, escolhe o naipe em `/bem-vindo` (C1, sem campo nome).
3. O app exibe Início, Repertório e Recados do coralista, ocultando rascunhos, apresentações em preparação e itens fora do período ativo.
4. Qualquer rota de escrita chamada enquanto em modo coralista retorna `403`.
5. Pelo menu do avatar (`C6`), o regente volta ao modo regente sem novo login.

## UC-07: Usar o app sem provedores externos

**Ator:** Regente
**Tipo:** `Frontend + Backend`
**Pré-condição:** nenhuma credencial de Drive ou Dropbox

### Fluxo Principal
1. `/api/drive/*`, `/api/import/google-drive` e `/api/storage/*` (exceto `/api/storage/usage`) respondem 404.
2. Importar e Configurações não exibem Drive nem Dropbox.

## UC-08: Apresentações (múltiplas datas, período ativo) e Músicas liberadas soltas (`R3b`)

**Ator:** Regente, Coralista
**Tipo:** `Frontend + Backend`
**Pré-condição:** sessão autenticada

### Fluxo Principal
1. O regente cria/edita apresentação com uma ou mais datas (YYYY-MM-DD, sem hora) e período ativo opcional (`activeFrom`, `activeUntil`).
2. O regente libera músicas soltas da Biblioteca (`R3b` em `/apresentacoes`) com período ativo opcional.
3. No modo coralista, apenas apresentações publicadas e músicas soltas ativas dentro do período (horário de Brasília) aparecem em destaque e entram no download automático; músicas `disponivel` aparecem em `Repertório > Todas as músicas`.

## UC-09: Dashboard 7C e Regras Visuais Estilo B

**Ator:** Regente, Coralista
**Tipo:** `Frontend`
**Pré-condição:** sessão autenticada

### Fluxo Principal
1. Início do regente mostra saudação por hora com `regenteName`, ações rápidas (`Nova apresentação`, `Importar pasta`), `Próxima apresentação` com progresso e chips, `Falta material`, `Recado aos coralistas` e `Armazenamento` com barra de 300 MB.
2. Início do coralista mostra saudação, `Meu naipe`, card verde da `Próxima apresentação` (texto branco/claro sobre verde, sem botão destacado `Ver as músicas`), `Recado do regente` e `Novidades`.
3. Nenhuma tela usa cores âmbar/dourado/laranja ou texto verde sobre fundo verde.
