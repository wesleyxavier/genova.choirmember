## ADDED Requirements

### Requirement: Coralista autenticado acessa os arquivos de músicas ativas e disponíveis
O sistema SHALL entregar, mediante sessão autenticada válida (`401` sem sessão), os arquivos ativos de músicas ativas ou disponíveis no modo coralista, mantendo bloqueados arquivos de rascunhos, apresentações em preparação/fora do período, músicas na lixeira e versões substituídas.

#### Scenario: Música ativa com sessão no modo coralista
- **WHEN** o usuário autenticado no modo coralista pede um arquivo de uma música ativa ou disponível
- **THEN** o sistema entrega o arquivo em stream com suporte a `Range` (206)

#### Scenario: Sem sessão
- **WHEN** uma requisição sem sessão pede `GET /api/files/:key`
- **THEN** o sistema responde `401`

#### Scenario: Música não ativa ou substituída no modo coralista
- **WHEN** o usuário no modo coralista pede um arquivo de uma música em rascunho, arquivada, na lixeira, vinculada apenas a apresentação em preparação/inativa, ou de versão substituída
- **THEN** o sistema não entrega o arquivo (403/404)

### Requirement: Download automático do que está ativo
O app SHALL baixar automaticamente, no browser, o PDF e os áudios de todos os naipes das músicas de apresentações ativas e das músicas avulsas ativas (dentro do período ativo). Não há tela de download. Músicas com status `disponivel` (não ativas) não entram no download automático e baixam ao clicar.

#### Scenario: Apresentação ativa
- **WHEN** o usuário abre o app no modo coralista com internet e existe uma apresentação ativa
- **THEN** os arquivos das músicas dela ficam salvos no browser, de todos os naipes

#### Scenario: Sem internet
- **WHEN** um arquivo já está salvo no browser e o usuário está sem internet
- **THEN** ele ouve o áudio e abre o PDF

### Requirement: Tocar enquanto baixa
Se o arquivo ainda não está no browser, o app SHALL baixá-lo quando o usuário clica na música para ouvir, e SHALL começar a tocar antes do fim do download. O BFF SHALL servir o arquivo do GridFS em stream, com suporte a `Range`.

#### Scenario: Primeiro clique
- **WHEN** o usuário clica para ouvir um áudio que não está no browser
- **THEN** o áudio toca durante o download e fica salvo no browser ao terminar

#### Scenario: Pedido parcial
- **WHEN** o cliente envia `Range` para um arquivo permitido
- **THEN** o BFF responde `206` com o intervalo pedido

### Requirement: Baixar sem restrição de naipe
O usuário no modo coralista SHALL poder ouvir e baixar o áudio de qualquer naipe e o PDF de qualquer música ativa ou disponível. O naipe escolhido no perfil MUST NOT restringir o acesso nem o download.

#### Scenario: Naipe diferente
- **WHEN** um usuário com naipe Soprano abre uma música ativa ou disponível
- **THEN** ele ouve e baixa também Contralto, Tenor e Baixo
