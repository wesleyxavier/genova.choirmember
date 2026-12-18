## ADDED Requirements

### Requirement: Storage atrás de uma interface
O BFF SHALL acessar arquivos somente pela interface `IFileStore` definida em `domain`. Use cases em `application` MUST NOT importar implementações concretas, o driver `mongodb` ou SDKs de provedores.

#### Scenario: Trocar a implementação
- **WHEN** um teste injeta uma implementação em memória de `IFileStore` nos use cases
- **THEN** upload, download e exclusão funcionam sem alteração nos use cases

### Requirement: Arquivos gravados no MongoDB
O sistema SHALL gravar PDFs e áudios no MongoDB via GridFS e registrar no `SongFile` a chave devolvida pelo storage.

#### Scenario: Upload de PDF
- **WHEN** o regente envia um PDF de até 10 MB para uma música
- **THEN** o conteúdo fica no GridFS e a música passa a referenciar o arquivo
- **AND** o download devolve os mesmos bytes

#### Scenario: Falha na gravação
- **WHEN** o GridFS recusa a gravação
- **THEN** o BFF responde erro, a UI mostra o erro e a música permanece sem alteração

#### Scenario: Falha ao vincular
- **WHEN** o arquivo é gravado e o vínculo com a música falha
- **THEN** o sistema apaga o arquivo recém-gravado e responde erro

### Requirement: Download autenticado
O BFF SHALL entregar arquivos do GridFS somente para sessão de regente nesta change, com o `Content-Type` gravado.

#### Scenario: Sem sessão
- **WHEN** uma requisição sem sessão de regente pede um arquivo
- **THEN** o BFF responde 401

### Requirement: Importação de pasta local
O Importar SHALL aceitar pasta local, enviar o conteúdo de cada arquivo ao BFF e marcar como concluído somente o arquivo que o BFF confirmou.

#### Scenario: Música nova
- **WHEN** o regente confirma a importação de uma música que não existe
- **THEN** o sistema cria a música com os arquivos gravados

#### Scenario: Soma à música existente
- **WHEN** "Hino X" tem Partitura, Soprano e Contralto e o regente importa um Tenor para "Hino X"
- **THEN** "Hino X" fica com Partitura, Soprano, Contralto e Tenor ativos

#### Scenario: Mesmo naipe
- **WHEN** "Hino X" tem Soprano e Tenor e o regente importa um novo Tenor para "Hino X"
- **THEN** o novo Tenor fica ativo, o Tenor anterior fica inativo e o Soprano não muda

#### Scenario: Falha parcial
- **WHEN** um de três arquivos falha
- **THEN** os outros dois ficam gravados e a tela mostra o arquivo que falhou com a ação "Tentar de novo"

#### Scenario: Tentar de novo
- **WHEN** o regente aciona "Tentar de novo"
- **THEN** o sistema envia só os arquivos não confirmados, sem duplicar os já gravados

### Requirement: Exclusão definitiva apaga os arquivos
O sistema SHALL apagar do storage todos os arquivos da música, ativos e inativos, antes de remover o documento da música.

#### Scenario: Exclusão concluída
- **WHEN** o regente exclui de vez uma música da Lixeira
- **THEN** os arquivos somem do GridFS e a música some do banco

#### Scenario: Storage falha
- **WHEN** o GridFS não consegue apagar um arquivo
- **THEN** a música continua na Lixeira e a resposta informa o erro

### Requirement: Provedores externos desativados
O sistema SHALL NOT se comunicar com Google Drive ou Dropbox. A UI MUST NOT oferecer esses provedores.

#### Scenario: Rotas externas
- **WHEN** qualquer cliente chama `/api/drive/*`, `/api/import/google-drive` ou `/api/storage/*`
- **THEN** o BFF responde 404 sem chamar serviço externo

#### Scenario: UI
- **WHEN** o regente abre Importar ou Configurações
- **THEN** não há opção de Google Drive nem de Dropbox
